import React from 'react';
import EnergySimulator from './Components/EnergySimulator';
import SafetyStory from './Components/SafetyStory';
import './ProNuclear.css';

export default function ProNuclearPage({ goHome }) {
    return (
        <div className="pronuclear-theme">
            
            {/* TOP NAVIGATION */}
            <header className="story-nav top">
                <button className="nav-back-btn" onClick={goHome}>← Back to Home</button>
            </header>

            {/* SCROLLYTELLING CONTENT */}
            <main className="scrolly-container page-margin-wrapper">
                
                {/* VIZ 1: Energy Baseline */}
                <EnergySimulator />
                {/* VIZ 2: The Safety Funnel */}
                <SafetyStory />
                {/** More viz components can be added here */}

            </main>

            {/* BOTTOM NAVIGATION */}
            <footer className="story-nav bottom">
                <button className="nav-back-btn" onClick={goHome}>↑ Back to Home</button>
            </footer>

        </div>
    );
}