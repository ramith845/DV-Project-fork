import React, { useEffect } from 'react';

export default function ProNuclearPage({ goHome }) {
    
    useEffect(() => {
        // 1. Push a "fake" state into the browser history so the back button has something to 'pop'
        window.history.pushState({ page: 'nuclear' }, '');

        // 2. Define the listener for the back button
        const handleBackButton = (event) => {
            // When the user hits 'Back', trigger the React function to show the landing page
            goHome();
        };

        // 3. Attach the listener
        window.addEventListener('popstate', handleBackButton);

        // 4. Cleanup: If the user navigates away via other means, remove the listener
        return () => {
            window.removeEventListener('popstate', handleBackButton);
        };
    }, [goHome]);

    return (
        <div className="pronuclear-theme" style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
            {/* No more Header or Footer. 
               The iframe now occupies the entire viewport.
            */}
            <main style={{ width: '100%', height: '100%', position: 'relative' }}>
                <iframe 
                    src="../../public/ProNuclearPage.html" 
                    title="Nuclear Reality"
                    style={{
                        width: '100%',
                        height: '100%',
                        border: 'none',
                        display: 'block'
                    }}
                />
            </main>
        </div>
    );
}