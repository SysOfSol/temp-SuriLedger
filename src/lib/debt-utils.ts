import { Debt } from "./types";

interface CurrentDebtValuation {
  currentOwedSRD: number;
  historicalValueSRD: number;
  purchasingPowerProtectedSRD: number; // Het "winst" effect voor de lener
}

export function calculateCurrentDebtValuation(
  debt: Debt,
  currentLiveRateToSRD: number, // Geleverd via je rates-service.ts
): CurrentDebtValuation {
  // Als de lening puur in SRD was en niet gekoppeld aan de koers, blijft de waarde vlak
  if (debt.initialCurrency === "SRD") {
    return {
      currentOwedSRD: debt.remainingAmount,
      historicalValueSRD: debt.remainingAmount,
      purchasingPowerProtectedSRD: 0,
    };
  }

  // Bereken de historische waarde in SRD op de dag van uitgifte
  const historicalValueSRD = debt.remainingAmount * debt.initialExchangeRate;

  let currentOwedSRD = 0;

  if (debt.rateLockMode === "FLOATING_CURRENT_RATE") {
    // Dynamische herberekening: openstaand valutabedrag * de koers van VANDAAG
    currentOwedSRD = debt.remainingAmount * currentLiveRateToSRD;
  } else {
    // Vastgezet: Blijft geëvalueerd tegen de startkoers
    currentOwedSRD = historicalValueSRD;
  }

  // Hoeveel SRD heeft de gebruiker extra te vorderen dankzij de koersstijging?
  const purchasingPowerProtectedSRD = Math.max(0, currentOwedSRD - historicalValueSRD);

  return {
    currentOwedSRD,
    historicalValueSRD,
    purchasingPowerProtectedSRD,
  };
}
