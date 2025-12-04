// services/blockchainService.js - BLOCKCHAIN IMPLEMENTATION FOR RIDE DATA
const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

class Block {
  constructor(index, timestamp, data, previousHash = '') {
    this.index = index;
    this.timestamp = timestamp;
    this.data = data;
    this.previousHash = previousHash;
    this.hash = this.calculateHash();
    this.nonce = 0;
  }

  calculateHash() {
    return crypto
      .createHash('sha256')
      .update(
        this.index +
        this.previousHash +
        this.timestamp +
        JSON.stringify(this.data) +
        this.nonce
      )
      .digest('hex');
  }

  mineBlock(difficulty) {
    while (this.hash.substring(0, difficulty) !== Array(difficulty + 1).join('0')) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
    console.log(`Block mined: ${this.hash}`);
  }
}

class Blockchain {
  constructor() {
    this.chain = [this.createGenesisBlock()];
    this.difficulty = 2; // Lower difficulty for faster processing
    this.pendingTransactions = [];
    this.miningReward = 10;
    this.blockchainFile = path.join(__dirname, '../data/blockchain.json');
    this.loadBlockchain();
  }

  createGenesisBlock() {
    return new Block(0, Date.now(), { type: 'genesis', message: 'Genesis Block - Quick Ride Blockchain' }, '0');
  }

  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  minePendingTransactions(miningRewardAddress) {
    const rewardTx = {
      type: 'mining_reward',
      from: 'network',
      to: miningRewardAddress,
      amount: this.miningReward,
      timestamp: Date.now(),
      rideId: null
    };

    this.pendingTransactions.push(rewardTx);

    const block = new Block(
      this.chain.length,
      Date.now(),
      { transactions: this.pendingTransactions },
      this.getLatestBlock().hash
    );

    block.mineBlock(this.difficulty);

    this.chain.push(block);
    this.pendingTransactions = [];

    this.saveBlockchain();
    return block;
  }

  addTransaction(transaction) {
    if (!transaction.from || !transaction.to || !transaction.rideData) {
      throw new Error('Transaction must include from, to, and rideData');
    }

    const transactionData = {
      ...transaction,
      timestamp: Date.now(),
      hash: this.calculateTransactionHash(transaction)
    };

    this.pendingTransactions.push(transactionData);
    return transactionData;
  }

  calculateTransactionHash(transaction) {
    return crypto
      .createHash('sha256')
      .update(
        transaction.from +
        transaction.to +
        JSON.stringify(transaction.rideData) +
        transaction.timestamp
      )
      .digest('hex');
  }

  getBalanceOfAddress(address) {
    let balance = 0;

    for (const block of this.chain) {
      for (const trans of block.data.transactions || []) {
        if (trans.from === address) {
          balance -= trans.amount || 0;
        }
        if (trans.to === address) {
          balance += trans.amount || 0;
        }
      }
    }

    return balance;
  }

  isChainValid() {
    for (let i = 1; i < this.chain.length; i++) {
      const currentBlock = this.chain[i];
      const previousBlock = this.chain[i - 1];

      if (currentBlock.hash !== currentBlock.calculateHash()) {
        return false;
      }

      if (currentBlock.previousHash !== previousBlock.hash) {
        return false;
      }
    }
    return true;
  }

  async saveBlockchain() {
    try {
      const dataDir = path.dirname(this.blockchainFile);
      await fs.mkdir(dataDir, { recursive: true });

      const blockchainData = {
        chain: this.chain.map(block => ({
          index: block.index,
          timestamp: block.timestamp,
          data: block.data,
          previousHash: block.previousHash,
          hash: block.hash,
          nonce: block.nonce
        })),
        pendingTransactions: this.pendingTransactions,
        lastSaved: Date.now()
      };

      await fs.writeFile(this.blockchainFile, JSON.stringify(blockchainData, null, 2));
      console.log('✅ Blockchain saved to disk');
    } catch (error) {
      console.error('❌ Failed to save blockchain:', error);
    }
  }

  async loadBlockchain() {
    try {
      const data = await fs.readFile(this.blockchainFile, 'utf8');
      const blockchainData = JSON.parse(data);

      this.chain = blockchainData.chain.map(blockData => {
        const block = new Block(
          blockData.index,
          blockData.timestamp,
          blockData.data,
          blockData.previousHash
        );
        block.hash = blockData.hash;
        block.nonce = blockData.nonce;
        return block;
      });

      this.pendingTransactions = blockchainData.pendingTransactions || [];
      console.log(`✅ Blockchain loaded: ${this.chain.length} blocks`);
    } catch (error) {
      console.log('ℹ️ No existing blockchain found, starting fresh');
    }
  }

  // Get ride data from blockchain
  getRideData(rideId) {
    const rideTransactions = [];

    for (const block of this.chain) {
      for (const trans of block.data.transactions || []) {
        if (trans.rideId === rideId) {
          rideTransactions.push({
            ...trans,
            blockIndex: block.index,
            blockHash: block.hash,
            blockTimestamp: block.timestamp
          });
        }
      }
    }

    return rideTransactions;
  }

  // Verify ride data integrity
  verifyRideData(rideId) {
    const rideTransactions = this.getRideData(rideId);

    if (rideTransactions.length === 0) {
      return { verified: false, reason: 'No ride data found in blockchain' };
    }

    // Check if all transactions for this ride are in valid blocks
    for (const transaction of rideTransactions) {
      const block = this.chain.find(b => b.index === transaction.blockIndex);
      if (!block || block.hash !== transaction.blockHash) {
        return { verified: false, reason: 'Block hash mismatch' };
      }
    }

    return {
      verified: true,
      transactions: rideTransactions.length,
      firstBlock: Math.min(...rideTransactions.map(t => t.blockIndex)),
      lastBlock: Math.max(...rideTransactions.map(t => t.blockIndex))
    };
  }
}

class BlockchainService {
  constructor() {
    this.blockchain = new Blockchain();
    this.networkNodes = [];
  }

  // Store ride data on blockchain
  async storeRideData(rideData) {
    try {
      const transaction = {
        type: 'ride_data',
        from: rideData.riderId,
        to: rideData.driverId,
        rideId: rideData.rideId,
        rideData: {
          pickupLocation: rideData.pickupLocation,
          dropoffLocation: rideData.dropoffLocation,
          distance: rideData.distance,
          fare: rideData.fare,
          timestamp: rideData.timestamp,
          route: rideData.route || [],
          waypoints: rideData.waypoints || []
        },
        amount: rideData.fare.totalFare,
        status: 'completed'
      };

      const storedTransaction = this.blockchain.addTransaction(transaction);

      // Mine a new block with the transaction
      const newBlock = this.blockchain.minePendingTransactions('network');

      console.log(`✅ Ride data stored on blockchain: ${rideData.rideId}`);
      console.log(`📦 Block #${newBlock.index} mined with hash: ${newBlock.hash.substring(0, 16)}...`);

      return {
        success: true,
        transaction: storedTransaction,
        block: {
          index: newBlock.index,
          hash: newBlock.hash,
          timestamp: newBlock.timestamp
        },
        blockchainVerification: this.blockchain.verifyRideData(rideData.rideId)
      };

    } catch (error) {
      console.error('❌ Failed to store ride data on blockchain:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Store payment transaction on blockchain
  async storePaymentTransaction(paymentData) {
    try {
      const transaction = {
        type: 'payment',
        from: paymentData.fromUserId, // rider
        to: paymentData.toUserId, // driver
        rideId: paymentData.rideId,
        rideData: {
          amount: paymentData.amount,
          currency: paymentData.currency || 'LSL',
          paymentMethod: paymentData.paymentMethod,
          timestamp: paymentData.timestamp
        },
        amount: paymentData.amount,
        status: 'completed'
      };

      const storedTransaction = this.blockchain.addTransaction(transaction);

      // Mine immediately for payment transactions
      const newBlock = this.blockchain.minePendingTransactions('payment-network');

      console.log(`💰 Payment stored on blockchain: ${paymentData.amount} ${paymentData.currency}`);
      console.log(`📦 Payment block #${newBlock.index} mined`);

      return {
        success: true,
        transaction: storedTransaction,
        block: {
          index: newBlock.index,
          hash: newBlock.hash,
          timestamp: newBlock.timestamp
        }
      };

    } catch (error) {
      console.error('❌ Failed to store payment on blockchain:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get blockchain statistics
  getStats() {
    return {
      totalBlocks: this.blockchain.chain.length,
      totalTransactions: this.blockchain.chain.reduce((total, block) =>
        total + (block.data.transactions ? block.data.transactions.length : 0), 0),
      pendingTransactions: this.blockchain.pendingTransactions.length,
      difficulty: this.blockchain.difficulty,
      isChainValid: this.blockchain.isChainValid(),
      latestBlock: {
        index: this.blockchain.getLatestBlock().index,
        hash: this.blockchain.getLatestBlock().hash,
        timestamp: this.blockchain.getLatestBlock().timestamp
      }
    };
  }

  // Get ride history from blockchain
  getRideHistory(userId) {
    const userTransactions = [];

    for (const block of this.blockchain.chain) {
      for (const trans of block.data.transactions || []) {
        if (trans.from === userId || trans.to === userId) {
          userTransactions.push({
            ...trans,
            blockIndex: block.index,
            blockHash: block.hash,
            blockTimestamp: block.timestamp
          });
        }
      }
    }

    return userTransactions.sort((a, b) => b.timestamp - a.timestamp);
  }

  // Verify ride data integrity
  verifyRideIntegrity(rideId) {
    return this.blockchain.verifyRideData(rideId);
  }

  // Get blockchain network info
  getNetworkInfo() {
    return {
      nodes: this.networkNodes.length,
      chainLength: this.blockchain.chain.length,
      difficulty: this.blockchain.difficulty,
      miningReward: this.blockchain.miningReward
    };
  }

  // Get user-specific blockchain statistics
  getUserBlockchainStats(userId) {
    const userTransactions = this.getRideHistory(userId);

    const stats = {
      totalTransactions: userTransactions.length,
      rideDataTransactions: 0,
      paymentTransactions: 0,
      miningRewards: 0,
      totalAmountSent: 0,
      totalAmountReceived: 0,
      firstTransaction: null,
      lastTransaction: null,
      uniqueRides: new Set()
    };

    userTransactions.forEach(transaction => {
      // Count transaction types
      if (transaction.type === 'ride_data') stats.rideDataTransactions++;
      if (transaction.type === 'payment') stats.paymentTransactions++;
      if (transaction.type === 'mining_reward') stats.miningRewards++;

      // Calculate amounts
      if (transaction.from === userId) {
        stats.totalAmountSent += transaction.amount || 0;
      }
      if (transaction.to === userId) {
        stats.totalAmountReceived += transaction.amount || 0;
      }

      // Track unique rides
      if (transaction.rideId) {
        stats.uniqueRides.add(transaction.rideId);
      }

      // Track timestamps
      if (!stats.firstTransaction || transaction.timestamp < stats.firstTransaction) {
        stats.firstTransaction = transaction.timestamp;
      }
      if (!stats.lastTransaction || transaction.timestamp > stats.lastTransaction) {
        stats.lastTransaction = transaction.timestamp;
      }
    });

    stats.uniqueRides = stats.uniqueRides.size;

    return stats;
  }
}

// Export singleton instance
const blockchainService = new BlockchainService();
module.exports = blockchainService;
