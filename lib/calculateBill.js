import { tariffConfig as defaultConfig } from "../tariff.config.js";

/**
 * Round a number using half-up rounding to the configured decimal places.
 * @param {number} value
 * @param {number} decimals
 * @returns {number}
 */
export function roundAmount(value, decimals = 2) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Parse an optional numeric field; empty/undefined/null becomes `fallback`.
 * Returns `NaN` for non-numeric strings so validation can reject them.
 */
function parseOptionalNumber(val, fallback = 0) {
  if (val === undefined || val === null || val === "") return fallback;
  const num = Number(val);
  return num;
}

/**
 * Validate tariff configuration structure so missing/broken config fails loudly.
 * @param {object} config
 * @returns {string[]} Array of error messages
 */
export function validateConfig(config) {
  const errors = [];
  if (!config || typeof config !== "object") {
    return ["Tariff config is missing or invalid."];
  }
  if (!config.categories || typeof config.categories !== "object") {
    errors.push("Tariff config must define categories.");
  }
  if (!config.vatRule || typeof config.vatRule.rate !== "number" || config.vatRule.rate < 0) {
    errors.push("Tariff config must define a valid non-negative vatRule.rate.");
  }
  if (
    !config.lateFeeRule ||
    typeof config.lateFeeRule.ratePerDay !== "number" ||
    config.lateFeeRule.ratePerDay < 0
  ) {
    errors.push("Tariff config must define a valid non-negative lateFeeRule.ratePerDay.");
  }
  return errors;
}

/**
 * Compute slab-wise energy charge for residential categories.
 */
function calculateSlabEnergy(units, slabs, decimals) {
  const breakdown = [];
  let prevLimit = 0;
  let remaining = units;
  let totalEnergy = 0;

  for (const slab of slabs) {
    if (remaining <= 0) break;

    const capacity = slab.upTo === null ? remaining : Math.max(0, slab.upTo - prevLimit);
    const slabUnits = Math.min(remaining, capacity);
    const amount = roundAmount(slabUnits * slab.rate, decimals);

    breakdown.push({
      label: slab.label,
      units: roundAmount(slabUnits, decimals),
      rate: slab.rate,
      amount,
    });

    totalEnergy = roundAmount(totalEnergy + amount, decimals);
    remaining -= slabUnits;
    if (slab.upTo !== null) {
      prevLimit = slab.upTo;
    }
  }

  return { energyCharge: totalEnergy, slabBreakdown: breakdown };
}

/**
 * Compute chargeable demand (kW) from config demandRule.
 */
function calculateDemandCharge(category, sanctionedLoad, mdi, decimals) {
  const rule = category.demandRule || { basis: "sanctioned_only", sanctionedMultiplier: 1 };
  const multiplier = rule.sanctionedMultiplier ?? 1;
  let chargeableKw = 0;

  if (rule.basis === "max_of_sanctioned_and_mdi") {
    chargeableKw = Math.max(mdi, sanctionedLoad * multiplier);
  } else {
    chargeableKw = sanctionedLoad * multiplier;
  }

  const demandCharge = roundAmount(chargeableKw * (category.demandChargePerKw || 0), decimals);
  return {
    chargeableDemandKw: roundAmount(chargeableKw, decimals),
    demandCharge,
  };
}

/**
 * Compute Power Factor (PF) and PF penalty/rebate adjustment.
 * Positive adjustment = penalty (added to bill); negative = rebate (subtracted).
 */
function calculatePowerFactor({
  pfRule,
  pfMode,
  kwh,
  kvarh,
  directPowerFactor,
  energyCharge,
  subtotalBeforePf,
  decimals,
}) {
  if (!pfRule || !pfRule.enabled) {
    return { pf: null, pfStatus: "not_applicable", pfAdjustment: 0, note: null };
  }

  let pf = 1.0;
  let note = null;

  if (pfMode === "direct") {
    pf = Math.min(1, Math.max(0, directPowerFactor));
  } else {
    // kWh / sqrt(kWh^2 + kVARh^2), handling 0/0 safely without NaN
    const apparent = Math.sqrt(kwh * kwh + kvarh * kvarh);
    if (apparent === 0) {
      pf = 1.0;
      note = "kWh and kVARh are both 0; Power Factor defaulted to 1.00.";
    } else {
      pf = Math.min(1, kwh / apparent);
    }
  }

  const roundedPf = roundAmount(pf, 4);
  const basisAmount = pfRule.basis === "subtotalBeforePf" ? subtotalBeforePf : energyCharge;

  if (pf < pfRule.penaltyThreshold) {
    const steps = (pfRule.penaltyThreshold - pf) / (pfRule.penaltyStep || 0.01);
    const penalty = roundAmount(basisAmount * steps * (pfRule.penaltyRatePerStep || 0), decimals);
    return {
      pf: roundedPf,
      pfStatus: "penalty",
      pfAdjustment: penalty,
      note,
    };
  }

  if (pfRule.rebateThreshold && pf > pfRule.rebateThreshold && pfRule.rebateRatePerStep) {
    const steps = (pf - pfRule.rebateThreshold) / (pfRule.rebateStep || 0.01);
    const rebate = roundAmount(basisAmount * steps * pfRule.rebateRatePerStep, decimals);
    return {
      pf: roundedPf,
      pfStatus: "rebate",
      pfAdjustment: rebate === 0 ? 0 : -rebate,
      note,
    };
  }

  return {
    pf: roundedPf,
    pfStatus: "normal",
    pfAdjustment: 0,
    note,
  };
}

/**
 * Pure Bangladesh postpaid electricity bill calculator (no React, no side effects).
 *
 * Note on meter replacement (V2): Replacing a meter (old final reading + new meter initial/present)
 * is a separate case from meter rollover and is planned for V2.
 *
 * @param {object} input
 * @param {object} [config=defaultConfig]
 * @returns {object} Result with `{ ok, blocked, errors, warnings, data }`
 */
export function calculateBill(input = {}, config = defaultConfig) {
  const configErrors = validateConfig(config);
  if (configErrors.length > 0) {
    return { ok: false, blocked: false, errors: configErrors, warnings: [], data: null };
  }

  const decimals = config.rounding?.decimals ?? 2;
  const errors = [];
  const warnings = [];

  const categoryCode = input.category;
  const category = config.categories?.[categoryCode];

  if (!category) {
    errors.push(`Unknown category: "${categoryCode || ""}".`);
  } else if (!category.enabled) {
    errors.push(category.disabledReason || `Category "${categoryCode}" is currently disabled.`);
  }

  // Parse common inputs
  const previousReading = parseOptionalNumber(input.previousReading, NaN);
  const presentReading = parseOptionalNumber(input.presentReading, NaN);
  const multiplyingFactor = parseOptionalNumber(input.multiplyingFactor, 1);
  const arrears = parseOptionalNumber(input.arrears, 0);
  const lateFeeDays = parseOptionalNumber(input.lateFeeDays, 0);
  const meterRollover = Boolean(input.meterRollover);
  const meterDigits = parseOptionalNumber(input.meterDigits, NaN);

  if (!Number.isFinite(previousReading) || previousReading < 0) {
    errors.push("Previous reading must be a non-negative number.");
  }
  if (!Number.isFinite(presentReading) || presentReading < 0) {
    errors.push("Present reading must be a non-negative number.");
  }
  if (!Number.isFinite(multiplyingFactor) || multiplyingFactor <= 0) {
    errors.push("Multiplying factor (MF) must be greater than 0.");
  }
  if (!Number.isFinite(arrears) || arrears < 0) {
    errors.push("Previous arrears must be a non-negative number.");
  }
  if (!Number.isFinite(lateFeeDays) || lateFeeDays < 0) {
    errors.push("Late fee days must be a non-negative number.");
  }

  if (errors.length > 0) {
    return { ok: false, blocked: false, errors, warnings, data: null };
  }

  // Rollover & units calculation
  let units = 0;
  let rolloverUsed = false;

  if (presentReading < previousReading) {
    if (!meterRollover) {
      warnings.push(
        "Present reading is less than previous reading (possible meter rollover). Enable 'Meter rollover' and enter meter digits to calculate."
      );
      return {
        ok: false,
        blocked: true,
        errors: ["Calculation blocked: present reading is less than previous reading."],
        warnings,
        data: null,
      };
    }

    if (!Number.isInteger(meterDigits) || meterDigits < 1 || meterDigits > 12) {
      errors.push("Enter a valid integer for meter digits (1 to 12) to calculate rollover.");
      return { ok: false, blocked: true, errors, warnings, data: null };
    }

    const rolloverMax = 10 ** meterDigits;
    if (previousReading >= rolloverMax || presentReading >= rolloverMax) {
      errors.push(
        `For a ${meterDigits}-digit meter, both readings must be less than ${rolloverMax}.`
      );
      return { ok: false, blocked: true, errors, warnings, data: null };
    }

    units = roundAmount((rolloverMax - previousReading + presentReading) * multiplyingFactor, decimals);
    rolloverUsed = true;
    warnings.push(
      `Meter rollover applied (${meterDigits} digits): (${rolloverMax} - ${previousReading} + ${presentReading}) × ${multiplyingFactor} = ${units} units.`
    );
  } else {
    units = roundAmount((presentReading - previousReading) * multiplyingFactor, decimals);
  }

  // Industrial / demand inputs
  const isIndustrial = category.type === "industrial";
  const sanctionedLoad = parseOptionalNumber(input.sanctionedLoad, 0);
  const mdi = parseOptionalNumber(input.mdi, 0);

  if (!Number.isFinite(sanctionedLoad) || sanctionedLoad < 0) {
    errors.push("Sanctioned load (kW) must be a non-negative number.");
  }
  if (isIndustrial && (!Number.isFinite(mdi) || mdi < 0)) {
    errors.push("Maximum demand (MDI kW) must be a non-negative number.");
  }

  // Billing mode (slab | flat | tou)
  const billingMode = category.supportsTou
    ? input.billingMode || category.defaultBillingMode || "flat"
    : "slab";

  let peakKwh = 0;
  let offPeakKwh = 0;
  if (isIndustrial && billingMode === "tou") {
    peakKwh = parseOptionalNumber(input.peakKwh, NaN);
    offPeakKwh = parseOptionalNumber(input.offPeakKwh, NaN);

    if (!Number.isFinite(peakKwh) || peakKwh < 0) {
      errors.push("Peak kWh must be a non-negative number for TOU billing.");
    }
    if (!Number.isFinite(offPeakKwh) || offPeakKwh < 0) {
      errors.push("Off-Peak kWh must be a non-negative number for TOU billing.");
    }
    if (
      Number.isFinite(peakKwh) &&
      Number.isFinite(offPeakKwh) &&
      Math.abs(peakKwh + offPeakKwh - units) > 1e-4
    ) {
      errors.push(
        `Peak (${peakKwh}) + Off-Peak (${offPeakKwh}) kWh must equal total units (${units}).`
      );
    }
  }

  // Power factor inputs (industrial)
  const pfMode = input.pfMode === "direct" ? "direct" : "kvah";
  const pfKwh = parseOptionalNumber(input.kwh, units);
  const pfKvarh = parseOptionalNumber(input.kvarh, 0);
  const directPowerFactor = parseOptionalNumber(input.directPowerFactor, 1);

  if (isIndustrial && category.powerFactorRule?.enabled) {
    if (pfMode === "direct") {
      if (!Number.isFinite(directPowerFactor) || directPowerFactor < 0 || directPowerFactor > 1) {
        errors.push("Direct power factor must be between 0 and 1.");
      }
    } else {
      if (!Number.isFinite(pfKwh) || pfKwh < 0) {
        errors.push("kWh for power factor must be a non-negative number.");
      }
      if (!Number.isFinite(pfKvarh) || pfKvarh < 0) {
        errors.push("kVARh for power factor must be a non-negative number.");
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, blocked: false, errors, warnings, data: null };
  }

  // 1. Energy charge
  let energyCharge = 0;
  let slabBreakdown = [];
  let touBreakdown = null;

  if (billingMode === "slab") {
    const slabResult = calculateSlabEnergy(units, category.slabs || [], decimals);
    energyCharge = slabResult.energyCharge;
    slabBreakdown = slabResult.slabBreakdown;
  } else if (billingMode === "tou") {
    const peakAmount = roundAmount(peakKwh * category.touRates.peak, decimals);
    const offPeakAmount = roundAmount(offPeakKwh * category.touRates.offPeak, decimals);
    energyCharge = roundAmount(peakAmount + offPeakAmount, decimals);
    touBreakdown = {
      peak: { units: peakKwh, rate: category.touRates.peak, amount: peakAmount },
      offPeak: { units: offPeakKwh, rate: category.touRates.offPeak, amount: offPeakAmount },
    };
  } else {
    energyCharge = roundAmount(units * (category.flatRate || 0), decimals);
  }

  // 2. Demand charge & Service charge
  const { chargeableDemandKw, demandCharge } = calculateDemandCharge(
    category,
    sanctionedLoad,
    mdi,
    decimals
  );
  const serviceCharge = roundAmount(category.serviceCharge || 0, decimals);

  // 3. Power factor adjustment
  const subtotalBeforePf = roundAmount(energyCharge + demandCharge + serviceCharge, decimals);
  const pfResult = calculatePowerFactor({
    pfRule: category.powerFactorRule,
    pfMode,
    kwh: pfKwh,
    kvarh: pfKvarh,
    directPowerFactor,
    energyCharge,
    subtotalBeforePf,
    decimals,
  });

  if (pfResult.note) {
    warnings.push(pfResult.note);
  }

  // 4. Subtotal
  const subtotal = roundAmount(
    energyCharge + demandCharge + serviceCharge + pfResult.pfAdjustment,
    decimals
  );

  // 5. Late fee & VAT (using explicit config bases)
  const chargeableLateDays = Math.max(0, lateFeeDays - (config.lateFeeRule.graceDays || 0));
  const lateFeeBase =
    config.lateFeeRule.base === "energy_only" ? energyCharge : subtotal;
  const lateFee = roundAmount(
    lateFeeBase * config.lateFeeRule.ratePerDay * chargeableLateDays,
    decimals
  );

  const roundedArrears = roundAmount(arrears, decimals);
  const vatBase =
    config.vatRule.base === "subtotal_plus_arrears_and_late_fee"
      ? roundAmount(subtotal + roundedArrears + lateFee, decimals)
      : subtotal;
  const vat = roundAmount(vatBase * config.vatRule.rate, decimals);

  // 6. Grand Total
  const total = roundAmount(subtotal + vat + roundedArrears + lateFee, decimals);

  return {
    ok: true,
    blocked: false,
    errors: [],
    warnings,
    data: {
      categoryCode,
      categoryName: category.name,
      categoryType: category.type,
      billingMode,
      billingMonth: input.billingMonth || "",
      voltageLevel: isIndustrial ? input.voltageLevel || category.voltageLevels?.[0] || "" : "",
      previousReading,
      presentReading,
      multiplyingFactor,
      rolloverUsed,
      units,
      slabBreakdown,
      touBreakdown,
      energyCharge,
      sanctionedLoad,
      mdi,
      chargeableDemandKw,
      demandCharge,
      serviceCharge,
      powerFactor: pfResult.pf,
      pfStatus: pfResult.pfStatus,
      pfAdjustment: pfResult.pfAdjustment,
      subtotal,
      vatRate: config.vatRule.rate,
      vatBase,
      vat,
      arrears: roundedArrears,
      lateFeeDays,
      chargeableLateDays,
      lateFee,
      total,
      configVersion: config.version,
      effectiveDate: config.effectiveDate,
      isPlaceholder: Boolean(config.isPlaceholder),
      disclaimer: config.disclaimer,
    },
  };
}
