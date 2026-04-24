import React, { useState, useMemo } from 'react';
import Gauge from './Gauge';
import { NUCLEAR_METRICS, SOLAR_METRICS, WIND_METRICS } from '../Data/Constants';

export default function EnergySimulator() {
    const [climate, setClimate] = useState('sunny');
    const [temp, setTemp] = useState(25);
    const [wind, setWind] = useState(14);

    const getSliderStyle = (val, min, max, colorCode) => {
        const percentage = ((val - min) / (max - min)) * 100;
        return { background: `linear-gradient(to right, ${colorCode} ${percentage}%, #DDD ${percentage}%)` };
    };

    const stats = useMemo(() => {
        // --- SOLAR CALCULATION ---
        let s = SOLAR_METRICS.WEATHER_EFFICIENCY[climate];
        if (temp > SOLAR_METRICS.TEMP_THRESHOLD_C) {
            s -= (temp - SOLAR_METRICS.TEMP_THRESHOLD_C) * SOLAR_METRICS.TEMP_DEGRADATION_FACTOR;
        }

        // --- WIND CALCULATION ---
        let w;
        if (wind >= WIND_METRICS.OPTIMAL_RANGE_MIN && wind <= WIND_METRICS.OPTIMAL_RANGE_MAX) {
            w = WIND_METRICS.EFFICIENCY.OPTIMAL;
        } else if (wind < WIND_METRICS.CUT_IN_SPEED || wind > WIND_METRICS.CUT_OUT_SPEED) {
            w = WIND_METRICS.EFFICIENCY.OFF;
        } else {
            w = WIND_METRICS.EFFICIENCY.SUB_OPTIMAL;
        }

        return { 
            solar: Math.max(0, s), 
            wind: w, 
            nuclear: NUCLEAR_METRICS.CAPACITY_FACTOR 
        };
    }, [climate, temp, wind]);

    return (
        <section className="story-beat">
            <div className="beat-text">
                <span className="kicker">01 // The Baseline</span>
                <h1>Dependence on Weather</h1>
                <p className="scrolly-text lead">
                    Nature is unpredictable, but our energy supply cannot afford to be.
                </p>
                <p className="scrolly-text">
                    Adjust the climate inputs to see the core vulnerability of <span className="hl-solar">Solar</span> and <span className="hl-wind">Wind</span>: their generation is tied entirely to the weather. 
                </p>
                <p className="scrolly-text">
                    <span className="hl-nuclear">Nuclear</span>, however, operates independently of the climate. Running steadily <strong>94% of the year</strong>, it provides the consistent, clean baseline power a modern grid actually requires.
                </p>
            </div>

            <div className="beat-viz">
                <div className="figma-container">
                    <aside className="control-sidebar">
                        <div className="v-stack">
                            <div className="input-card">
                                <label><span className="icon">☀️</span> Weather</label>
                                <div className="btn-group">
                                    <button className={climate === 'sunny' ? 'active' : ''} onClick={() => setClimate('sunny')}>Sunny</button>
                                    <button className={climate === 'cloudy' ? 'active' : ''} onClick={() => setClimate('cloudy')}>Cloudy</button>
                                    <button className={climate === 'stormy' ? 'active' : ''} onClick={() => setClimate('stormy')}>Stormy</button>
                                </div>
                            </div>
                            <div className="input-card">
                                <div className="label-row">
                                    <span><span className="icon">🌡️</span> Temp (°C)</span>
                                    <span>{temp}°C</span>
                                </div>
                                <input type="range" min="-10" max="40" value={temp} onChange={(e) => setTemp(Number(e.target.value))} className="slider-yellow" style={getSliderStyle(temp, -10, 40, '#FFC107')} />
                            </div>
                            <div className="input-card">
                                <div className="label-row">
                                    <span><span className="icon">🌬️</span> Wind (m/s)</span>
                                    <span>{wind} m/s</span>
                                </div>
                                <input type="range" min="0" max="30" value={wind} onChange={(e) => setWind(Number(e.target.value))} className="slider-blue" style={getSliderStyle(wind, 0, 30, '#00B4D8')} />
                            </div>
                        </div>
                    </aside>
                    <main className="display-main">
                        <h2 className="viz-header">NET OPERATIONAL EFFICIENCY (%)</h2>
                        <div className="gauge-grid">
                            <Gauge label="SOLAR" color="#FFB800" icon="☀️" value={stats.solar} />
                            <Gauge label="WIND" color="#00A8E8" icon="✇" value={stats.wind} />
                            <Gauge label="NUCLEAR" color="#9D72FF" icon="⚛" value={stats.nuclear} />
                        </div>
                    </main>
                </div>
            </div>
        </section>
    );
}