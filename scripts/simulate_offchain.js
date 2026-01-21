const { ethers } = require("hardhat");

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Simulating off-chain voting with account:", deployer.address);

    // Ideally we would fetch the deployed address from a file or env, 
    // but for this standalone script we might need to deploy or just attach if we knew the address.
    // For demonstration, let's deploy a fresh instance or assume we plug in an address.
    // Let's deploy a fresh one for the demo to be self-contained, or we can use the `deploy.js` logic.
    // Requirement says "A simple script to demonstrate off-chain vote result attestation".

    // Let's assume deployment is done and we just want to show the interaction.
    // We will deploy a fresh Governor for this script to ensure it works out of the box.

    console.log("Deploying fresh Mock Governor for simulation...");
    const GOVToken = await ethers.getContractFactory("GOVToken");
    const token = await GOVToken.deploy("DAO Token", "GT", ethers.parseEther("1000"));
    await token.waitForDeployment();

    const DAOTimelock = await ethers.getContractFactory("DAOTimelock");
    const timelock = await DAOTimelock.deploy(0, [], [], deployer.address); // 0 delay for demo
    await timelock.waitForDeployment();

    const DAOGovernor = await ethers.getContractFactory("DAOGovernor");
    const governor = await upgrades.deployProxy(DAOGovernor, [await token.getAddress(), await timelock.getAddress()], {
        kind: 'uups',
        initializer: 'initialize'
    });
    await governor.waitForDeployment();
    console.log("Governor deployed at:", await governor.getAddress());

    // Simulate off-chain calculation
    console.log("Performing off-chain voting calculation...");
    const proposalId = 12345; // Simulated Proposal ID
    const offChainassed = true; // Result from Snapshot/Off-chain system
    console.log(`Off-chain result for Proposal ${proposalId}: ${offChainassed ? "PASSED" : "FAILED"}`);

    // Submit result on-chain
    console.log("Submitting result on-chain...");
    const tx = await governor.submitOffchainVoteResult(proposalId, offChainassed);
    const receipt = await tx.wait();

    // Check for event
    const event = receipt.logs.find(log => {
        try {
            const parsed = governor.interface.parseLog(log);
            return parsed.name === "OffchainVoteResultSubmitted";
        } catch (e) { return false; }
    });

    if (event) {
        console.log("Success! Event emitted:", governor.interface.parseLog(event).args);
        console.log("Off-chain vote result successfully attested on-chain.");
    } else {
        console.error("Event not found!");
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
