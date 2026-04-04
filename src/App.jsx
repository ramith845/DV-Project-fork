import React, { useState } from "react";
import ProNuclearPage from "./ProNuclear/ProNuclearPage";

function App() {
  const [currentView, setCurrentView] = useState("landing");

  if (currentView === "pronuclear") {
    return <ProNuclearPage goHome={() => setCurrentView("landing")} />;
  }

  return (
    <main className="landing-page">
      <h2 className="course-title">CSE 578 - Data Vis Project</h2>
      <h1 className="project-title">Energy Perspectives Scrollytelling</h1>
      
      <div className="button-group">
        <button 
          className="nav-btn primary" 
          onClick={() => setCurrentView("pronuclear")}
        >
          Pro-Nuclear Story
        </button>
        
        <button 
          className="nav-btn" 
          onClick={() => alert("Second view not yet implemented!")}
        >
          Alternative Perspective
        </button>
      </div>
    </main>
  );
}

export default App;