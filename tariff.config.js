// TODO: Replace with official BERC/distributor rates
// NOTE: Every numeric rate, slab, fee, and threshold below is a PLACEHOLDER for development/testing.
// Do NOT treat these numbers as official Bangladesh tariff rates.

export const tariffConfig = {
  // Flag used by the UI to show a prominent "Demo rates, not real" warning banner
  isPlaceholder: true,

  // Shown in the calculator UI & printed bill header
  version: "PLACEHOLDER-v0.1",
  effectiveDate: "YYYY-MM-DD (Placeholder)",
  currency: "BDT",
  currencySymbol: "৳",
  disclaimer: "Estimated bill, may differ from actual bill",

  // Rounding rule: round each bill line item to 2 decimals, then sum
  rounding: {
    decimals: 2,
    strategy: "round_each_line_then_sum",
  },

  // Explicit VAT rule (PLACEHOLDER)
  // base: "subtotal" | "subtotal_plus_arrears_and_late_fee"
  vatRule: {
    rate: 0.05, // PLACEHOLDER: 5% VAT
    base: "subtotal",
  },

  // Explicit Late Fee rule (PLACEHOLDER)
  // base: "subtotal" | "energy_only"
  lateFeeRule: {
    graceDays: 0,
    ratePerDay: 0.001, // PLACEHOLDER: 0.1% per chargeable day
    base: "subtotal",
  },

  categories: {
    "LT-A": {
      code: "LT-A",
      name: "LT-A (Residential)",
      type: "residential",
      enabled: true,
      supportsTou: false,
      defaultBillingMode: "slab",

      // PLACEHOLDER slab-wise energy rates (units in kWh)
      // `upTo: null` means unlimited upper bound
      slabs: [
        { label: "0 - 75 units", upTo: 75, rate: 5.0 }, // PLACEHOLDER
        { label: "76 - 200 units", upTo: 200, rate: 7.0 }, // PLACEHOLDER
        { label: "201 - 300 units", upTo: 300, rate: 8.0 }, // PLACEHOLDER
        { label: "301 - 400 units", upTo: 400, rate: 9.0 }, // PLACEHOLDER
        { label: "Above 400 units", upTo: null, rate: 12.0 }, // PLACEHOLDER
      ],

      // PLACEHOLDER fixed & demand charges
      demandChargePerKw: 40.0, // PLACEHOLDER
      demandRule: {
        // basis: "sanctioned_only" | "max_of_sanctioned_and_mdi"
        basis: "sanctioned_only",
        sanctionedMultiplier: 1.0,
      },
      serviceCharge: 20.0, // PLACEHOLDER fixed monthly service charge
      powerFactorRule: {
        enabled: false,
      },
    },

    "LT-C": {
      code: "LT-C",
      name: "LT-C (Small Industry)",
      type: "industrial",
      enabled: true,
      supportsTou: true,
      defaultBillingMode: "flat", // "flat" or "tou"
      voltageLevels: ["LT (230V / 400V)"],

      // PLACEHOLDER energy rates
      flatRate: 10.0, // PLACEHOLDER
      touRates: {
        peak: 12.0, // PLACEHOLDER
        offPeak: 9.0, // PLACEHOLDER
      },

      // PLACEHOLDER demand & service charges
      demandChargePerKw: 80.0, // PLACEHOLDER
      demandRule: {
        // TODO: Verify exact distributor/BERC minimum demand rule
        // basis: "max_of_sanctioned_and_mdi" => max(MDI, sanctionedLoad * sanctionedMultiplier)
        basis: "max_of_sanctioned_and_mdi",
        sanctionedMultiplier: 1.0, // PLACEHOLDER
      },
      serviceCharge: 100.0, // PLACEHOLDER fixed monthly service charge

      // PLACEHOLDER Power Factor (PF) penalty & rebate rule
      powerFactorRule: {
        enabled: true,
        // If PF < penaltyThreshold: penalty = basisAmount * ((penaltyThreshold - PF) / penaltyStep) * penaltyRatePerStep
        penaltyThreshold: 0.95, // PLACEHOLDER
        penaltyStep: 0.01,
        penaltyRatePerStep: 0.01, // PLACEHOLDER: 1% per 0.01 below 0.95
        // Optional rebate if PF > rebateThreshold
        rebateThreshold: 0.98, // PLACEHOLDER
        rebateStep: 0.01,
        rebateRatePerStep: 0.005, // PLACEHOLDER: 0.5% rebate per 0.01 above 0.98
        basis: "energyCharge", // "energyCharge" | "subtotalBeforePf"
      },
    },

    "MT-3": {
      code: "MT-3",
      name: "MT-3 (Medium Tension Industry)",
      type: "industrial",
      enabled: true,
      supportsTou: true,
      defaultBillingMode: "tou",
      voltageLevels: ["11 kV", "33 kV"],

      flatRate: 10.5, // PLACEHOLDER
      touRates: {
        peak: 13.0, // PLACEHOLDER
        offPeak: 9.5, // PLACEHOLDER
      },

      demandChargePerKw: 90.0, // PLACEHOLDER
      demandRule: {
        basis: "max_of_sanctioned_and_mdi",
        sanctionedMultiplier: 1.0, // PLACEHOLDER
      },
      serviceCharge: 250.0, // PLACEHOLDER

      powerFactorRule: {
        enabled: true,
        penaltyThreshold: 0.95, // PLACEHOLDER
        penaltyStep: 0.01,
        penaltyRatePerStep: 0.01, // PLACEHOLDER
        rebateThreshold: 0.98, // PLACEHOLDER
        rebateStep: 0.01,
        rebateRatePerStep: 0.005, // PLACEHOLDER
        basis: "energyCharge",
      },
    },
  },
};

export default tariffConfig;
