// src/App.jsx
import React, { useState, useEffect } from 'react';
import './App.css'; // We'll create this file next

const API_URL = 'http://localhost:3000';

function App() {
    const [chain, setChain] = useState([]);
    const [status, setStatus] = useState('');

    // useEffect is the React Hook for fetching data when the component loads
    useEffect(() => {
        fetchChain();
    }, []);

    const fetchChain = async () => {
        const response = await fetch(`${API_URL}/blocks`);
        const data = await response.json();
        setChain(data);
    };

    const handleNotarize = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const documentContent = await file.text();
        setStatus('Notarizing...');

        await fetch(`${API_URL}/notarize`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ documentContent }),
        });

        setStatus('Notarization successful!');
        fetchChain(); // Refresh the chain
        event.target.value = null; // Clear file input
    };

    return (
        <div className="container">
            <header><h1>ChronoStamp <span>📜</span></h1></header>

            <div className="card">
                <h2>Notarize a New Document</h2>
                <input type="file" onChange={handleNotarize} />
                <p>{status}</p>
            </div>

            <div className="card">
                <h2>Blockchain Explorer</h2>
                {chain.map((block, index) => (
                    <div key={block.hash} className="block">
                        <p><strong>Block #{index}</strong></p>
                        <p><strong>Timestamp:</strong> {new Date(block.timestamp).toLocaleString()}</p>
                        <p><strong>Data:</strong> {index === 0 ? block.data : `Hash: ${block.data.documentHash}`}</p>
                        <p><strong>Hash:</strong> {block.hash}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default App;