import React, { useState, useMemo } from 'react';
import Gauge from './Gauge';

export default function EnergySimulator() {
    const [climate, setClimate] = useState('sunny');
    const [temp, setTemp] = useState(25);
    const [wind, setWind] = useState(14);

    const getSliderStyle = (val, min, max, colorCode) => {
        const percentage = ((val - min) / (max - min)) * 100;
        return { background: `linear-gradient(to right, ${colorCode} ${percentage}%, #DDD ${percentage}%)` };
    };

    const stats = useMemo(() => {
        let s = climate === 'sunny' ? 88 : climate === 'cloudy' ? 35 : 10;
        if (temp > 25) s -= (temp - 25) * 0.4;
        let w = (wind >= 11 && wind <= 16) ? 82 : (wind < 4 || wind > 24) ? 0 : 45;
        return { solar: Math.max(0, s), wind: w, nuclear: 94.2 };
    }, [climate, temp, wind]);

    return (
        <section className="story-beat">
            <div className="beat-text">
                <span className="kicker">01 // The Baseline</span>
                <h1>Dependence on Nature</h1>
                <p className="scrolly-text lead">
                    Nature is unpredictable, but our energy supply cannot afford to be.
                </p>
                <p className="scrolly-text">
                    Adjust the climate inputs to see the core vulnerability of <span className="hl-solar">Solar</span> and <span className="hl-wind">Wind</span>: their generation is tied entirely to the weather. 
                </p>
                <p className="scrolly-text">
                    <span className="hl-nuclear">Nuclear</span>, however, operates independently of the climate. Running steadily at <strong>94% capacity</strong>, it provides the consistent, clean baseline power a modern grid actually requires.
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