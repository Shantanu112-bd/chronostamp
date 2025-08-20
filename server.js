// server.js
const express = require('express');
const cors = require('cors');
const { WebSocketServer, WebSocket } = require('ws'); // Import WebSocket library
const { Blockchain, Block } = require('./blockchain');
const SHA256 = require('crypto-js/sha256');

// --- P2P Network Setup ---
// Use different ports for different nodes. Start with 3001.
// To run multiple nodes, open new terminals and use:
// > PEERS=ws://localhost:3001 HTTP_PORT=3002 node server.js
// > PEERS=ws://localhost:3001,ws://localhost:3002 HTTP_PORT=3003 node server.js
const HTTP_PORT = process.env.HTTP_PORT || 3001;
const PEERS = process.env.PEERS ? process.env.PEERS.split(',') : [];

const sockets = []; // List of connected peer sockets

// --- Message Types for P2P Communication ---
const MessageType = {
    QUERY_LATEST: 0,
    QUERY_ALL: 1,
    RESPONSE_BLOCKCHAIN: 2
};

// --- Blockchain and Express App Initialization ---
const chronoStampChain = new Blockchain();
const app = express();
app.use(cors());
app.use(express.json());

// --- API Endpoints (Largely the same) ---
app.get('/blocks', (req, res) => {
    res.json(chronoStampChain.chain);
});

app.post('/notarize', (req, res) => {
    const { documentContent } = req.body;
    if (!documentContent) return res.status(400).send('Document content is required.');

    const documentHash = SHA256(documentContent).toString();
    const newBlock = new Block(Date.now(), { documentHash });
    
    // Add the block and then broadcast it to the network
    chronoStampChain.addBlock(newBlock);
    broadcast(responseLatestMsg()); // Broadcast the new latest block
    
    console.log('Block added:', newBlock.hash);
    res.status(201).json({ message: 'Document notarized and broadcasted!', block: newBlock });
});

// --- P2P Server Logic ---
const initP2PServer = (p2pPort) => {
    const server = new WebSocketServer({ port: p2pPort });
    server.on('connection', ws => initConnection(ws));
    console.log(`P2P server listening on port: ${p2pPort}`);
};

const initConnection = (ws) => {
    sockets.push(ws);
    initMessageHandler(ws);
    initErrorHandler(ws);
    write(ws, queryChainLengthMsg()); // On connect, ask the peer for its latest block
};

// --- P2P Message Handling ---
const initMessageHandler = (ws) => {
    ws.on('message', (data) => {
        const message = JSON.parse(data);
        console.log('Received message:', message.type);

        switch (message.type) {
            case MessageType.QUERY_LATEST:
                write(ws, responseLatestMsg());
                break;
            case MessageType.QUERY_ALL:
                write(ws, responseChainMsg());
                break;
            case MessageType.RESPONSE_BLOCKCHAIN:
                handleBlockchainResponse(message);
                break;
        }
    });
};

const initErrorHandler = (ws) => {
    const closeConnection = (ws) => {
        console.log('Connection failed to peer:', ws.url);
        sockets.splice(sockets.indexOf(ws), 1);
    };
    ws.on('close', () => closeConnection(ws));
    ws.on('error', () => closeConnection(ws));
};

const handleBlockchainResponse = (message) => {
    const receivedBlocks = JSON.parse(message.data).sort((b1, b2) => b1.index - b2.index);
    const latestBlockReceived = receivedBlocks[receivedBlocks.length - 1];
    const latestBlockHeld = chronoStampChain.getLatestBlock();

    if (latestBlockReceived.index > latestBlockHeld.index) {
        console.log('Blockchain possibly behind. We got: ' + latestBlockReceived.index + ' We have: ' + latestBlockHeld.index);
        if (latestBlockHeld.hash === latestBlockReceived.previousHash) {
            console.log("We can append the received block to our chain");
            chronoStampChain.chain.push(latestBlockReceived);
            broadcast(responseLatestMsg());
        } else if (receivedBlocks.length === 1) {
            console.log("We have to query the chain from our peer");
            broadcast(queryAllMsg());
        } else {
            console.log("Received blockchain is longer than current blockchain. Replacing.");
            chronoStampChain.replaceChain(receivedBlocks);
        }
    } else {
        console.log('Received blockchain is not longer than current blockchain. Do nothing.');
    }
};

// --- P2P Helper Functions ---
const connectToPeers = (newPeers) => {
    newPeers.forEach((peer) => {
        const ws = new WebSocket(peer);
        ws.on('open', () => initConnection(ws));
        ws.on('error', () => console.log('Connection failed'));
    });
};

const queryChainLengthMsg = () => ({ 'type': MessageType.QUERY_LATEST });
const queryAllMsg = () => ({ 'type': MessageType.QUERY_ALL });
const responseChainMsg = () => ({
    'type': MessageType.RESPONSE_BLOCKCHAIN,
    'data': JSON.stringify(chronoStampChain.chain)
});
const responseLatestMsg = () => ({
    'type': MessageType.RESPONSE_BLOCKCHAIN,
    'data': JSON.stringify([chronoStampChain.getLatestBlock()])
});

const write = (ws, message) => ws.send(JSON.stringify(message));
const broadcast = (message) => sockets.forEach(socket => write(socket, message));

// --- Start Everything ---
connectToPeers(PEERS);
const server = app.listen(HTTP_PORT, () => {
    console.log(`HTTP Server listening on port: ${HTTP_PORT}`);
});
initP2PServer(parseInt(HTTP_PORT) + 1); // Run P2P on the next port