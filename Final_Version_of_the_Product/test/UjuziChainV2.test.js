import { expect } from "chai";
import hre from "hardhat";

const { ethers } = hre;
const id = (value) => ethers.encodeBytes32String(value);

describe("UjuziChainV2", function () {
  let contract;
  let admin;
  let issuer;
  let secondIssuer;
  let recruiter;
  let other;

  beforeEach(async function () {
    [admin, issuer, secondIssuer, recruiter, other] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("UjuziChainV2");
    contract = await Factory.deploy();
    await contract.waitForDeployment();

    await contract.registerInstitution(issuer.address);
    await contract.registerInstitution(secondIssuer.address);
    await contract.connect(issuer).issueCredential(id("UC-1"), "STU-1", "BSc");
  });

  it("assigns the deployer as admin and starts with the configured capped fee", async function () {
    expect(await contract.admin()).to.equal(admin.address);
    const fee = await contract.verificationFee();
    expect(fee).to.equal(ethers.parseEther("0.00005"));
    expect(fee).to.be.lte(await contract.MAX_FEE());
  });

  it("allows only the admin to register or remove institutions", async function () {
    await expect(contract.connect(other).registerInstitution(other.address))
      .to.be.revertedWith("Caller is not admin");
    await expect(contract.registerInstitution(ethers.ZeroAddress)).to.be.revertedWith("Zero address");
    await expect(contract.registerInstitution(issuer.address)).to.be.revertedWith("Institution already approved");

    await contract.removeInstitution(secondIssuer.address);
    expect(await contract.approvedInstitutions(secondIssuer.address)).to.equal(false);
  });

  it("allows approved institutions to issue credentials", async function () {
    await contract.connect(secondIssuer).issueCredential(id("UC-2"), "STU-2", "Diploma");
    const record = await contract.credentials(id("UC-2"));
    expect(record.studentId).to.equal("STU-2");
    expect(record.degree).to.equal("Diploma");
    expect(record.isValid).to.equal(true);
    expect(record.issuer).to.equal(secondIssuer.address);
  });

  it("rejects unapproved issuers, zero IDs, empty fields and duplicate IDs", async function () {
    await expect(contract.connect(other).issueCredential(id("UC-3"), "STU-3", "BSc"))
      .to.be.revertedWith("Caller is not an approved institution");
    await expect(contract.connect(issuer).issueCredential(ethers.ZeroHash, "STU-0", "BSc"))
      .to.be.revertedWith("Invalid credential ID");
    await expect(contract.connect(issuer).issueCredential(id("UC-4"), "", "BSc"))
      .to.be.revertedWith("Student reference required");
    await expect(contract.connect(issuer).issueCredential(id("UC-4"), "STU-4", ""))
      .to.be.revertedWith("Credential title required");
    await expect(contract.connect(issuer).issueCredential(id("UC-1"), "STU-X", "MSc"))
      .to.be.revertedWith("Credential already issued");
  });

  it("prevents another approved institution from revoking the credential", async function () {
    await expect(contract.connect(secondIssuer).revokeCredential(id("UC-1")))
      .to.be.revertedWith("Not the credential issuer");
    const record = await contract.verifyCredential(id("UC-1"));
    expect(record.isValid).to.equal(true);
    expect(record.issuer).to.equal(issuer.address);
  });

  it("allows the original issuer to revoke once and rejects repeat revocation", async function () {
    await contract.connect(issuer).revokeCredential(id("UC-1"));
    const record = await contract.verifyCredential(id("UC-1"));
    expect(record.isValid).to.equal(false);
    expect(record.studentId).to.equal("STU-1");
    expect(record.issuer).to.equal(issuer.address);

    await expect(contract.connect(issuer).revokeCredential(id("UC-1")))
      .to.be.revertedWith("Already revoked");
  });

  it("rejects revocation of an unknown credential", async function () {
    await expect(contract.connect(issuer).revokeCredential(id("UNKNOWN")))
      .to.be.revertedWith("Credential not found");
  });

  it("prevents a removed institution from issuing new credentials but preserves its historical records", async function () {
    await contract.removeInstitution(issuer.address);
    await expect(contract.connect(issuer).issueCredential(id("UC-5"), "STU-5", "BSc"))
      .to.be.revertedWith("Caller is not an approved institution");

    const historical = await contract.verifyCredential(id("UC-1"));
    expect(historical.isValid).to.equal(true);
    expect(historical.issuer).to.equal(issuer.address);
  });

  it("returns an empty invalid result for an unknown credential", async function () {
    const record = await contract.verifyCredential(id("MISSING"));
    expect(record.isValid).to.equal(false);
    expect(record.studentId).to.equal("");
    expect(record.degree).to.equal("");
    expect(record.issuer).to.equal(ethers.ZeroAddress);
  });

  it("allows free read-only verification and emits a certification event for a paid check", async function () {
    const before = await contract.verifyCredential(id("UC-1"));
    expect(before.isValid).to.equal(true);

    const fee = await contract.verificationFee();
    await expect(contract.connect(recruiter).certifyVerification(id("UC-1"), fee, { value: fee }))
      .to.emit(contract, "VerificationCertified")
      .withArgs(id("UC-1"), recruiter.address, true, fee);
  });

  it("rejects incorrect payments and payments above the caller's fee limit", async function () {
    const fee = await contract.verificationFee();
    await expect(contract.connect(recruiter).certifyVerification(id("UC-1"), fee, { value: fee + 1n }))
      .to.be.revertedWith("Send the exact fee");
    await expect(contract.connect(recruiter).certifyVerification(id("UC-1"), fee, { value: fee - 1n }))
      .to.be.revertedWith("Send the exact fee");

    const increasedFee = fee * 2n;
    await contract.setVerificationFee(increasedFee);
    await expect(contract.connect(recruiter).certifyVerification(id("UC-1"), fee, { value: increasedFee }))
      .to.be.revertedWith("Fee is above your limit");
  });

  it("enforces the fee cap and admin-only fee changes", async function () {
    const cap = await contract.MAX_FEE();
    await contract.setVerificationFee(cap);
    await expect(contract.setVerificationFee(cap + 1n)).to.be.revertedWith("Fee above the hard cap");
    await expect(contract.connect(other).setVerificationFee(0)).to.be.revertedWith("Caller is not admin");
  });

  it("supports a zero certification fee and rejects unknown credential certification", async function () {
    await contract.setVerificationFee(0);
    await expect(contract.connect(recruiter).certifyVerification(id("UC-1"), 0, { value: 0 }))
      .to.emit(contract, "VerificationCertified");
    await expect(contract.connect(recruiter).certifyVerification(id("MISSING"), 0, { value: 0 }))
      .to.be.revertedWith("Credential not found");
  });

  it("rejects plain ETH transfers", async function () {
    await expect(recruiter.sendTransaction({ to: await contract.getAddress(), value: 1n })).to.be.reverted;
  });

  it("transfers admin control through a two-step acceptance", async function () {
    await contract.proposeAdmin(other.address);
    expect(await contract.admin()).to.equal(admin.address);
    await expect(contract.connect(recruiter).acceptAdmin()).to.be.revertedWith("Not the proposed admin");
    await contract.connect(other).acceptAdmin();
    expect(await contract.admin()).to.equal(other.address);
    expect(await contract.pendingAdmin()).to.equal(ethers.ZeroAddress);
  });
});
