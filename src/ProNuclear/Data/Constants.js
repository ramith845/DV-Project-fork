/**
 * This belongs to energy efficiency board
 */

// src: https://www.energy.gov/ne/articles/nuclear-power-most-reliable-energy-source-and-its-not-even-close
export const NUCLEAR_METRICS = {
    CAPACITY_FACTOR: 94.2
};

// src: https://www.energysage.com/solar/solar-panels-on-cloudy-days/
// src: https://www.pveducation.org/pvcdrom/solar-cell-operation/effect-of-temperature
export const SOLAR_METRICS = {
    WEATHER_EFFICIENCY: {
        sunny: 88,
        cloudy: 25, 
        stormy: 10
    },
    TEMP_THRESHOLD_C: 25,
    TEMP_DEGRADATION_FACTOR: 0.4 
};

// src: https://bolandnewenergy.com/wind-turbine-power-curve/
export const WIND_METRICS = {
    OPTIMAL_RANGE_MIN: 11,
    OPTIMAL_RANGE_MAX: 16,
    CUT_IN_SPEED: 4,
    CUT_OUT_SPEED: 24,
    
    EFFICIENCY: {
        OPTIMAL: 82,     
        SUB_OPTIMAL: 45, 
        OFF: 0           
    }
};

// src: https://ourworldindata.org/grapher/death-rates-from-energy-production-per-twh
export const SAFETY_METRICS = [
    { id: "coal", label: "Coal", risk: 24.6, color: "#C0392B" },       // Deep Red
    { id: "oil", label: "Oil", risk: 18.4, color: "#D35400" },         // Burnt Orange
    { id: "gas", label: "Gas", risk: 2.8, color: "#F39C12" },          // Golden Yellow
    { id: "hydro", label: "Hydro", risk: 1.3, color: "#7CB342" },      // Light Green
    { id: "safe", label: "Wind, Nuclear & Solar", risk: 0.04, color: "#2E7D32" } // Dark Green
];