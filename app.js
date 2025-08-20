// app.js
document.addEventListener('DOMContentLoaded', () => {
    // --- Elements for Notarization ---
    const notarizeButton = document.getElementById('notarizeButton');
    const fileInput = document.getElementById('fileInput');
    const statusMessage = document.getElementById('statusMessage');
    
    // --- Elements for Verification ---
    const verifyButton = document.getElementById('verifyButton');
    const verifyFileInput = document.getElementById('verifyFileInput');
    const verifyStatusMessage = document.getElementById('verifyStatusMessage');

    // --- Common Elements & Constants ---
    const blockchainContainer = document.getElementById('blockchain');
    const API_URL = 'http://localhost:3000';

    // --- Reusable SHA256 Hashing Function for the Browser ---
    // Uses the built-in Web Crypto API
    async function sha256(message) {
        const msgBuffer = new TextEncoder().encode(message); // Encode as UTF-8
        const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer); // Hash the message
        const hashArray = Array.from(new Uint8Array(hashBuffer)); // Convert buffer to byte array
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join(''); // Convert bytes to hex string
        return hashHex;
    }

    // --- Blockchain Functions ---

    // 1. Function to fetch and display the entire blockchain
    const fetchChain = async () => {
        try {
            const response = await fetch(`${API_URL}/blocks`);
            const blocks = await response.json();
            blockchainContainer.innerHTML = ''; // Clear previous view

            blocks.forEach((block, index) => {
                const blockElement = document.createElement('div');
                blockElement.classList.add('block');

                // Nicely format the data for display
                const data = index === 0 ? block.data : `Document Hash: ${block.data.documentHash}`;
                
                blockElement.innerHTML = `
                    <p><strong>Block #${index}</strong></p>
                    <p><strong>Timestamp:</strong> ${new Date(block.timestamp).toLocaleString()}</p>
                    <p><strong>Data:</strong> ${data}</p>
                    <p><strong>Hash:</strong> ${block.hash}</p>
                    <p><strong>Previous Hash:</strong> ${block.previousHash}</p>
                `;
                blockchainContainer.appendChild(blockElement);
            });
        } catch (error) {
            console.error('Failed to fetch blockchain:', error);
            blockchainContainer.innerHTML = '<p style="color: red;">Could not connect to the backend server.</p>';
        }
    };

    // --- Event Listeners ---

    // 2. Event listener for the "Stamp & Notarize" button
    notarizeButton.addEventListener('click', () => {
        const file = fileInput.files[0];
        if (!file) {
            statusMessage.textContent = 'Please select a file first!';
            statusMessage.style.color = 'red';
            return;
        }

        const reader = new FileReader();
        reader.readAsText(file);
        reader.onload = async (event) => {
            const documentContent = event.target.result;
            statusMessage.textContent = 'Notarizing...';
            statusMessage.style.color = 'orange';

            try {
                const response = await fetch(`${API_URL}/notarize`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ documentContent }),
                });

                if (!response.ok) throw new Error('Failed to notarize');

                const result = await response.json();
                statusMessage.textContent = result.message;
                statusMessage.style.color = 'green';
                fileInput.value = ''; // Clear the file input
                
                // Refresh the chain view to show the new block
                await fetchChain();

            } catch (error) {
                statusMessage.textContent = 'Error: Could not notarize the document.';
                statusMessage.style.color = 'red';
                console.error('Notarization error:', error);
            }
        };
    });

    // 3. Event listener for the "Check Document" (Verify) button
    verifyButton.addEventListener('click', () => {
        const file = verifyFileInput.files[0];
        if (!file) {
            verifyStatusMessage.textContent = 'Please select a file to verify!';
            verifyStatusMessage.style.color = 'red';
            return;
        }

        const reader = new FileReader();
        reader.readAsText(file);
        reader.onload = async (event) => {
            const documentContent = event.target.result;
            verifyStatusMessage.textContent = 'Verifying...';
            verifyStatusMessage.style.color = 'orange';

            // Verification happens entirely on the frontend by checking the fetched chain
            const response = await fetch(`${API_URL}/blocks`);
            const blocks = await response.json();
            
            const fileHash = await sha256(documentContent);
            
            let found = false;
            let foundBlock = null;

            // Search the chain for a matching hash (skip the Genesis block)
            for (let i = 1; i < blocks.length; i++) {
                if (blocks[i].data.documentHash === fileHash) {
                    found = true;
                    foundBlock = blocks[i];
                    break;
                }
            }

            if (found) {
                verifyStatusMessage.style.color = 'green';
                verifyStatusMessage.textContent = `✅ Verified! This document was notarized on ${new Date(foundBlock.timestamp).toLocaleString()}. (Block #${blocks.indexOf(foundBlock)})`;
            } else {
                verifyStatusMessage.style.color = 'red';
                verifyStatusMessage.textContent = `❌ Not Found. This document's fingerprint is not on the blockchain.`;
            }
        };
    });

    // --- Initial Load ---
    
    // Fetch and display the blockchain when the page first loads
    fetchChain();
});