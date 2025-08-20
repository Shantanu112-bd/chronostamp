// blockchain.js
const SHA256 = require('crypto-js/sha256');

class Block {
    constructor(timestamp, data, previousHash = '') {
        this.timestamp = timestamp;
        this.data = data;
        this.previousHash = previousHash;
        this.nonce = 0; // The value we change to find a valid hash
        this.hash = this.calculateHash();
    }

    calculateHash() {
        // The nonce is included in the hash calculation
        return SHA256(this.previousHash + this.timestamp + JSON.stringify(this.data) + this.nonce).toString();
    }

    mineBlock(difficulty) {
        // Loop until the hash starts with a certain number of zeros
        while (this.hash.substring(0, difficulty) !== Array(difficulty + 1).join("0")) {
            this.nonce++;
            this.hash = this.calculateHash();
        }
        console.log("BLOCK MINED: " + this.hash);
    }
}

class Blockchain {
    constructor() {
        this.chain = [this.createGenesisBlock()];
        this.difficulty = 2; // Defines the number of leading zeros required for a valid hash
    }

    createGenesisBlock() {
        return new Block(Date.now(), "Genesis Block", "0");
    }

    getLatestBlock() {
        return this.chain[this.chain.length - 1];
    }

    addBlock(newBlock) {
        newBlock.previousHash = this.getLatestBlock().hash;
        newBlock.mineBlock(this.difficulty); // Proof of Work is performed here
        this.chain.push(newBlock);
    }

    isChainValid(chainToValidate = this.chain) {
        for (let i = 1; i < chainToValidate.length; i++) {
            const currentBlock = chainToValidate[i];
            const previousBlock = chainToValidate[i - 1];

            // Check if the block's stored hash is correct
            if (currentBlock.hash !== currentBlock.calculateHash()) {
                console.error('Invalid hash for block #' + i);
                return false;
            }

            // Check if the chain is correctly linked
            if (currentBlock.previousHash !== previousBlock.hash) {
                console.error('Chain broken at block #' + i);
                return false;
            }
        }
        return true;
    }

    replaceChain(newChain) {
        // Replace the current chain with a longer, valid chain (consensus)
        if (newChain.length <= this.chain.length) {
            console.log('Received chain is not longer than the current chain.');
            return;
        } else if (!this.isChainValid(newChain)) {
            console.log('The received chain is not valid.');
            return;
        }

        console.log('Replacing blockchain with the new valid, longer chain.');
        this.chain = newChain;
    }
}

// Export the classes for use in server.js
module.exports = { Blockchain, Block };