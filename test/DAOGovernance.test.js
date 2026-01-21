const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time, mine } = require("@nomicfoundation/hardhat-network-helpers");

describe("DAOGovernance", function () {
    let token, timelock, governor, treasury;
    let owner, addr1, addr2, addr3;

    beforeEach(async function () {
        [owner, addr1, addr2, addr3] = await ethers.getSigners();

        // Deploy Token
        const GOVToken = await ethers.getContractFactory("GOVToken");
        token = await GOVToken.deploy("DAO Token", "GT", ethers.parseEther("1000"));
        await token.waitForDeployment();
        await token.delegate(owner.address);

        // Deploy Timelock
        const DAOTimelock = await ethers.getContractFactory("DAOTimelock");
        timelock = await DAOTimelock.deploy(86400, [], [], owner.address);
        await timelock.waitForDeployment();

        // Deploy Governor
        const DAOGovernor = await ethers.getContractFactory("DAOGovernor");
        governor = await upgrades.deployProxy(DAOGovernor, [await token.getAddress(), await timelock.getAddress()], {
            kind: 'uups',
            initializer: 'initialize'
        });
        await governor.waitForDeployment();

        // Deploy Treasury
        const Treasury = await ethers.getContractFactory("Treasury");
        treasury = await Treasury.deploy(await timelock.getAddress());
        await treasury.waitForDeployment();

        // Setup Roles
        const proposerRole = await timelock.PROPOSER_ROLE();
        const executorRole = await timelock.EXECUTOR_ROLE();
        const adminRole = await timelock.DEFAULT_ADMIN_ROLE();

        await timelock.grantRole(proposerRole, await governor.getAddress());
        await timelock.grantRole(executorRole, await governor.getAddress());
        await timelock.grantRole(adminRole, await governor.getAddress());
    });

    it("Should allow delegation and tracking of votes", async function () {
        const amount = ethers.parseEther("50");
        await token.transfer(addr1.address, amount);
        await token.connect(addr1).delegate(addr1.address);
        expect(await token.getVotes(addr1.address)).to.equal(amount);
    });

    it("Should execute a proposal end-to-end", async function () {
        const amount = ethers.parseEther("50");
        await token.transfer(addr1.address, amount);
        await token.connect(addr1).delegate(addr1.address);

        await owner.sendTransaction({ to: await treasury.getAddress(), value: ethers.parseEther("10") });

        const treasuryAddr = await treasury.getAddress();
        const description = "Proposal #1: Withdraw 1 ETH";
        const transferCalldata = treasury.interface.encodeFunctionData("withdrawFunds", [addr1.address, ethers.parseEther("1")]);

        const proposeTx = await governor.connect(addr1).propose(
            [treasuryAddr],
            [0],
            [transferCalldata],
            description
        );
        const receipt = await proposeTx.wait();

        const descriptionHash = ethers.id(description);
        const proposalId = await governor.hashProposal(
            [treasuryAddr],
            [0],
            [transferCalldata],
            descriptionHash
        );

        // Wait 1 day + 1 block
        await mine(7201);

        // Vote
        await governor.connect(addr1).castVote(proposalId, 1);

        // Wait 1 week + 1 block
        await mine(50401);

        // Queue
        await governor.queue(
            [treasuryAddr],
            [0],
            [transferCalldata],
            descriptionHash
        );

        // Wait 1 day + 1 second
        await time.increase(86401);

        // Execute
        await expect(
            governor.execute(
                [treasuryAddr],
                [0],
                [transferCalldata],
                descriptionHash
            )
        ).to.changeEtherBalance(addr1, ethers.parseEther("1"));
    });

    it("Should verify off-chain vote result simulation", async function () {
        const proposalId = 12345;
        await expect(governor.submitOffchainVoteResult(proposalId, true))
            .to.emit(governor, "OffchainVoteResultSubmitted")
            .withArgs(proposalId, true);
    });
});
