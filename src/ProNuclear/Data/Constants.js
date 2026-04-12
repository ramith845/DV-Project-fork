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