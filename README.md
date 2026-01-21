# DAO Governance System

This project implements a complete on-chain DAO governance system using OpenZeppelin constructs, featuring a Governance Token, Timelock Controller, Governor contract (UUPS upgradeable), and a Treasury. It also includes a simulated off-chain voting integration.

## Project Overview

The system allows `GOVToken` holders to propose, vote on, and execute changes. It incorporates:
- **GOVToken**: ERC20 token with voting capabilities (`ERC20Votes`) and delegation.
- **DAOTimelock**: Enforces a time delay before approved proposals can be executed.
- **DAOGovernor**: Manages the proposal lifecycle (Propose -> Vote -> Queue -> Execute). It is upgradeable (UUPS) to allow future enhancements.
- **Treasury**: A sample contract managed by the DAO, holding funds that can only be withdrawn via governance.

## Setup

### Prerequisites
- Node.js (v18+)
- Docker (optional, for containerized environment)

### Installation
1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure Environment:
   Create a `.env` file (see `.env.example`, currently empty/unneeded for local test) if utilizing public networks.
   ```bash
   # .env
   # RPC_URL=...
   # PRIVATE_KEY=...
   ```

## Development

### Compiling Contracts
```bash
npx hardhat compile
```

### Running Tests
The test suite covers the full governance lifecycle and off-chain simulation.
```bash
npx hardhat test
```

### Deployment (Local)
To deploy all contracts to the local Hardhat network:
```bash
npx hardhat run scripts/deploy.js
```
This script deploys the Token, Timelock, Governor, and Treasury, and sets up the necessary roles (Proposer, Executor) for the Governor on the Timelock.

### Off-Chain Voting Simulation
This script demonstrates the `submitOffchainVoteResult` functionality of the Governor.
```bash
npx hardhat run scripts/simulate_offchain.js
```

## Docker usage

Build and run tests inside a Docker container:
```bash
docker-compose run test
```

Start specific services:
```bash
docker-compose up node      # Starts local node
docker-compose run deploy   # Deploys to local node
```

## Design Decisions

- **OpenZeppelin 5.0**: Used for latest security standards and gas optimizations.
- **UUPS Upgradeability**: The `DAOGovernor` is implemented as a UUPS upgradeable contract. This is crucial for DAOs to evolve their governance logic without migrating the entire system.
- **Off-Chain Integrations**: A `submitOffchainVoteResult` function (protected by Admin role) is added to `DAOGovernor` to conceptually demonstrate how an Oracle or Snapshot bridge would submit voting results on-chain.
- **Security**: 
    - `GOVToken` uses `ERC20Permit` for gas-less approvals.
    - Timelock enforces delays to prevent malicious takeovers.
    - `Treasury` funds are strictly controlled by the `Ownable` modifier, with ownership transferred to the Timelock.
