import React from 'react';
import SafetyFunnel from './SafetyFunnel';

export default function SafetyStory() {
    return (
        <section className="story-beat flipped safety-story">
            <div className="beat-text">
                <span className="kicker">02 // The Safety Reality</span>
                <h1>Just As Safe</h1>
                <p className="scrolly-text lead">
                    Public perception of energy risk rarely aligns with statistical reality.
                </p>
                <p className="scrolly-text">
                    While industrial accidents dominate headlines, the invisible, daily toll of fossil fuel pollution causes exponentially more harm. When evaluating mortality rates per Terawatt-hour of energy produced, <strong>Coal</strong> and <strong>Oil</strong> operate at risk levels magnitudes higher than alternatives.
                </p>
                <p className="scrolly-text">
                    At the very bottom of the funnel, <span className="hl-nuclear">Nuclear</span> sits firmly alongside Solar and Wind as one of the safest forms of energy generation in human history.
                </p>
            </div>

            <div className="beat-viz">
                <SafetyFunnel />
            </div>
        </section>
    );
}