import { describe, it, expect } from "vitest";
import { calculateBill } from "./calculateBill.js";
import { tariffConfig } from "../tariff.config.js";

describe("calculateBill", () => {
  it("1. calculates normal residential (LT-A) bill across slabs", () => {
    // 150 units: 75 * 5 = 375, 75 * 7 = 525 => energy = 900
    // demand (sanctioned 2 kW * 40) = 80, service = 20 => subtotal = 1000
    // VAT (5%) = 50 => total = 1050
    const res = calculateBill({
      category: "LT-A",
      previousReading: 1000,
      presentReading: 1150,
      multiplyingFactor: 1,
      sanctionedLoad: 2,
    });

    expect(res.ok).toBe(true);
    expect(res.data.units).toBe(150);
    expect(res.data.slabBreakdown).toHaveLength(2);
    expect(res.data.energyCharge).toBe(900);
    expect(res.data.demandCharge).toBe(80);
    expect(res.data.serviceCharge).toBe(20);
    expect(res.data.subtotal).toBe(1000);
    expect(res.data.vat).toBe(50);
    expect(res.data.total).toBe(1050);
  });

  it("2. handles slab boundary accurately (75 vs 76 units)", () => {
    const atLimit = calculateBill({
      category: "LT-A",
      previousReading: 0,
      presentReading: 75,
    });
    const aboveLimit = calculateBill({
      category: "LT-A",
      previousReading: 0,
      presentReading: 76,
    });

    expect(atLimit.ok).toBe(true);
    expect(atLimit.data.slabBreakdown).toHaveLength(1);
    expect(atLimit.data.energyCharge).toBe(375); // 75 * 5

    expect(aboveLimit.ok).toBe(true);
    expect(aboveLimit.data.slabBreakdown).toHaveLength(2);
    expect(aboveLimit.data.slabBreakdown[1].units).toBe(1);
    expect(aboveLimit.data.energyCharge).toBe(382); // 375 + (1 * 7)
  });

  it("3. applies multiplying factor (MF > 1) correctly", () => {
    // (2100 - 2000) * 10 = 1000 units @ flat 10 = 10000
    // demand max(30, 40) * 80 = 3200, service = 100 => subtotal = 13300
    // VAT 5% = 665 => total = 13965
    const res = calculateBill({
      category: "LT-C",
      previousReading: 2000,
      presentReading: 2100,
      multiplyingFactor: 10,
      sanctionedLoad: 40,
      mdi: 30,
      pfMode: "direct",
      directPowerFactor: 0.96,
    });

    expect(res.ok).toBe(true);
    expect(res.data.units).toBe(1000);
    expect(res.data.energyCharge).toBe(10000);
    expect(res.data.chargeableDemandKw).toBe(40);
    expect(res.data.demandCharge).toBe(3200);
    expect(res.data.pfAdjustment).toBe(0);
    expect(res.data.subtotal).toBe(13300);
    expect(res.data.vat).toBe(665);
    expect(res.data.total).toBe(13965);
  });

  it("4. handles zero consumption without crashing", () => {
    const res = calculateBill({
      category: "LT-A",
      previousReading: 500,
      presentReading: 500,
      sanctionedLoad: 1,
    });

    expect(res.ok).toBe(true);
    expect(res.data.units).toBe(0);
    expect(res.data.energyCharge).toBe(0);
    expect(res.data.demandCharge).toBe(40);
    expect(res.data.serviceCharge).toBe(20);
    expect(res.data.subtotal).toBe(60);
    expect(res.data.vat).toBe(3);
    expect(res.data.total).toBe(63);
  });

  it("5. applies low Power Factor (PF < 0.95) penalty for industrial", () => {
    // kWh = 800, kVARh = 600 => apparent = 1000 => PF = 0.80
    // penalty steps = (0.95 - 0.80) / 0.01 = 15 => 15 * 1% = 15% of energyCharge
    // energy = 1000 * 10 = 10000 => penalty = 1500
    const res = calculateBill({
      category: "LT-C",
      previousReading: 0,
      presentReading: 1000,
      sanctionedLoad: 20,
      mdi: 25,
      pfMode: "kvah",
      kwh: 800,
      kvarh: 600,
    });

    expect(res.ok).toBe(true);
    expect(res.data.powerFactor).toBe(0.8);
    expect(res.data.pfStatus).toBe("penalty");
    expect(res.data.pfAdjustment).toBe(1500);
    expect(res.data.demandCharge).toBe(2000); // max(25, 20) * 80
    expect(res.data.subtotal).toBe(13600); // 10000 + 2000 + 100 + 1500
    expect(res.data.vat).toBe(680);
    expect(res.data.total).toBe(14280);
  });

  it("6. handles PF 0/0 divide-by-zero safely and caps PF at 1.0", () => {
    const res = calculateBill({
      category: "LT-C",
      previousReading: 100,
      presentReading: 100,
      sanctionedLoad: 10,
      mdi: 0,
      pfMode: "kvah",
      kwh: 0,
      kvarh: 0,
    });

    expect(res.ok).toBe(true);
    expect(res.data.powerFactor).toBe(1);
    expect(Number.isNaN(res.data.powerFactor)).toBe(false);
    expect(res.data.pfAdjustment).toBe(0);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it("7. returns error on TOU peak + off-peak sum mismatch", () => {
    const res = calculateBill({
      category: "LT-C",
      previousReading: 0,
      presentReading: 500,
      billingMode: "tou",
      peakKwh: 200,
      offPeakKwh: 250, // 450 != 500
    });

    expect(res.ok).toBe(false);
    expect(res.errors[0]).toMatch(/must equal total units/i);
  });

  it("8. blocks calculation when present < previous without rollover enabled", () => {
    const res = calculateBill({
      category: "LT-A",
      previousReading: 9980,
      presentReading: 20,
      meterRollover: false,
    });

    expect(res.ok).toBe(false);
    expect(res.blocked).toBe(true);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it("9. calculates rollover when enabled and validates readings < 10^digits", () => {
    // 5-digit meter: (100000 - 99900 + 50) * 1 = 150 units
    const validRollover = calculateBill({
      category: "LT-A",
      previousReading: 99900,
      presentReading: 50,
      meterRollover: true,
      meterDigits: 5,
      sanctionedLoad: 2,
    });

    expect(validRollover.ok).toBe(true);
    expect(validRollover.data.rolloverUsed).toBe(true);
    expect(validRollover.data.units).toBe(150);
    expect(validRollover.data.total).toBe(1050);

    // Invalid rollover: reading >= 10^4
    const invalidRollover = calculateBill({
      category: "LT-A",
      previousReading: 99900,
      presentReading: 50,
      meterRollover: true,
      meterDigits: 4,
    });

    expect(invalidRollover.ok).toBe(false);
    expect(invalidRollover.blocked).toBe(true);
  });

  it("10. golden test: verifies exact line-by-line bill against a fixed fixture (replace with real bill)", () => {
    // TODO: Replace readings, rates, and expected total below with a real Bangladesh bill
    const goldenFixtureConfig = {
      ...tariffConfig,
      isPlaceholder: false,
      vatRule: { rate: 0.05, base: "subtotal" },
      lateFeeRule: { graceDays: 0, ratePerDay: 0.002, base: "subtotal" },
      categories: {
        ...tariffConfig.categories,
        "LT-A": {
          ...tariffConfig.categories["LT-A"],
          slabs: [
            { label: "0 - 75", upTo: 75, rate: 5.26 },
            { label: "76 - 200", upTo: 200, rate: 7.2 },
            { label: "Above 200", upTo: null, rate: 7.59 },
          ],
          demandChargePerKw: 42,
          serviceCharge: 10,
        },
      },
    };

    // 220 units: (75 * 5.26 = 394.50) + (125 * 7.20 = 900.00) + (20 * 7.59 = 151.80) = 1446.30
    // Demand (2 kW * 42) = 84.00, Service = 10.00 => Subtotal = 1540.30
    // VAT (5% of 1540.30) = 77.02, Arrears = 100.00, Late fee (5 days * 0.2% * 1540.30) = 15.40
    // Total = 1540.30 + 77.02 + 100.00 + 15.40 = 1732.72
    const res = calculateBill(
      {
        category: "LT-A",
        previousReading: 4100,
        presentReading: 4320,
        multiplyingFactor: 1,
        sanctionedLoad: 2,
        arrears: 100,
        lateFeeDays: 5,
      },
      goldenFixtureConfig
    );

    expect(res.ok).toBe(true);
    expect(res.data.energyCharge).toBe(1446.3);
    expect(res.data.demandCharge).toBe(84);
    expect(res.data.serviceCharge).toBe(10);
    expect(res.data.subtotal).toBe(1540.3);
    expect(res.data.vat).toBe(77.02);
    expect(res.data.lateFee).toBe(15.4);
    expect(res.data.total).toBe(1732.72);
  });

  it("11. calculates enabled MT-3 industrial TOU bill", () => {
    const mt3EnabledConfig = {
      ...tariffConfig,
      categories: {
        ...tariffConfig.categories,
        "MT-3": { ...tariffConfig.categories["MT-3"], enabled: true },
      },
    };
    // 1000 units = 400 peak * 13 (5200) + 600 offPeak * 9.5 (5700) = 10900
    // demand max(50, 40) * 90 = 4500, service = 250, PF = 0.96 => 0 adj
    // subtotal = 15650, VAT 5% = 782.50 => total = 16432.50
    const res = calculateBill(
      {
        category: "MT-3",
        previousReading: 0,
        presentReading: 1000,
        sanctionedLoad: 40,
        mdi: 50,
        billingMode: "tou",
        peakKwh: 400,
        offPeakKwh: 600,
        pfMode: "direct",
        directPowerFactor: 0.96,
        voltageLevel: "11 kV",
      },
      mt3EnabledConfig
    );

    expect(res.ok).toBe(true);
    expect(res.data.energyCharge).toBe(10900);
    expect(res.data.demandCharge).toBe(4500);
    expect(res.data.serviceCharge).toBe(250);
    expect(res.data.subtotal).toBe(15650);
    expect(res.data.vat).toBe(782.5);
    expect(res.data.total).toBe(16432.5);
  });
});
