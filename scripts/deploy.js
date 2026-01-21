const { ethers, upgrades } = require("hardhat");

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying contracts with the account:", deployer.address);

    // 1. Deploy GOVToken
    console.log("Deploying GOVToken...");
    const GOVToken = await ethers.getContractFactory("GOVToken");
    const token = await GOVToken.deploy("DAO Token", "GT", ethers.parseEther("1000000"));
    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();
    console.log("GOVToken deployed to:", tokenAddress);

    // 2. Deploy DAOTimelock
    console.log("Deploying DAOTimelock...");
    const minDelay = 86400;
    const DAOTimelock = await ethers.getContractFactory("DAOTimelock");
    const timelock = await DAOTimelock.deploy(minDelay, [], [], deployer.address);
    await timelock.waitForDeployment();
    const timelockAddress = await timelock.getAddress();
    console.log("DAOTimelock deployed to:", timelockAddress);

    // 3. Deploy DAOGovernor (Upgradeable)
    console.log("Deploying DAOGovernor...");
    const DAOGovernor = await ethers.getContractFactory("DAOGovernor");
    const governor = await upgrades.deployProxy(DAOGovernor, [tokenAddress, timelockAddress], {
        kind: "uups",
        initializer: "initialize",
    });
    await governor.waitForDeployment();
    const governorAddress = await governor.getAddress();
    console.log("DAOGovernor deployed to:", governorAddress);

    // 4. Deploy Treasury
    console.log("Deploying Treasury...");
    const Treasury = await ethers.getContractFactory("Treasury");
    const treasury = await Treasury.deploy(timelockAddress);
    await treasury.waitForDeployment();
    const treasuryAddress = await treasury.getAddress();
    console.log("Treasury deployed to:", treasuryAddress);

    // 5. Setup Roles
    console.log("Setting up Timelock roles...");
    const proposerRole = await timelock.PROPOSER_ROLE();
    const executorRole = await timelock.EXECUTOR_ROLE();

    await (await timelock.grantRole(proposerRole, governorAddress)).wait();
    await (await timelock.grantRole(executorRole, governorAddress)).wait();

    console.log("Deployment Complete!");
    console.table({
        GOVToken: tokenAddress,
        DAOTimelock: timelockAddress,
        DAOGovernor: governorAddress,
        Treasury: treasuryAddress,
    });
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
