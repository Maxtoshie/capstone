// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * UjuziChainV2
 *
 * Registry controls:
 * - Platform admin approves/removes institution wallets.
 * - Only an approved institution can issue credentials.
 * - Every credential records its issuing institution.
 * - Only that issuing institution can revoke its credential.
 * - Credential identifiers are unique and cannot be overwritten.
 * - Revocation is one-way in this registry; re-issuance requires a new ID.
 *
 * Production note: deploy this revised source as a new contract. It does not
 * modify the already deployed V1 address. The V1 address must not be described
 * as having these V2/V3 protections.
 */
contract UjuziChainV2 {
    uint256 public constant MAX_FEE = 0.0005 ether;

    address public admin;
    address public pendingAdmin;
    uint256 public verificationFee = 0.00005 ether;
    uint256 private _lock = 1;

    struct Credential {
        string studentId;
        string degree;
        bool isValid;
        address issuer;
    }

    mapping(address => bool) public approvedInstitutions;
    mapping(bytes32 => Credential) public credentials;
    mapping(bytes32 => bool) public exists;

    event InstitutionRegistered(address indexed institution);
    event InstitutionRemoved(address indexed institution);
    event CredentialIssued(bytes32 indexed credentialId, address indexed issuer, string studentId);
    event CredentialRevoked(bytes32 indexed credentialId, address indexed issuer);
    event VerificationCertified(bytes32 indexed credentialId, address indexed verifier, bool isValid, uint256 feePaid);
    event FeeChanged(uint256 oldFee, uint256 newFee);
    event AdminTransferStarted(address indexed current, address indexed proposed);
    event AdminTransferred(address indexed previous, address indexed current);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Caller is not admin");
        _;
    }

    modifier onlyApprovedInstitution() {
        require(approvedInstitutions[msg.sender], "Caller is not an approved institution");
        _;
    }

    modifier nonReentrant() {
        require(_lock == 1, "Reentrant call");
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor() {
        admin = msg.sender;
    }

    function registerInstitution(address institution) external onlyAdmin {
        require(institution != address(0), "Zero address");
        require(!approvedInstitutions[institution], "Institution already approved");
        approvedInstitutions[institution] = true;
        emit InstitutionRegistered(institution);
    }

    function removeInstitution(address institution) external onlyAdmin {
        require(institution != address(0), "Zero address");
        approvedInstitutions[institution] = false;
        emit InstitutionRemoved(institution);
    }

    function setVerificationFee(uint256 newFee) external onlyAdmin {
        require(newFee <= MAX_FEE, "Fee above the hard cap");
        emit FeeChanged(verificationFee, newFee);
        verificationFee = newFee;
    }

    function proposeAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "Zero address");
        pendingAdmin = newAdmin;
        emit AdminTransferStarted(admin, newAdmin);
    }

    function acceptAdmin() external {
        require(msg.sender == pendingAdmin, "Not the proposed admin");
        emit AdminTransferred(admin, msg.sender);
        admin = msg.sender;
        pendingAdmin = address(0);
    }

    function issueCredential(bytes32 credentialId, string memory studentId, string memory degree)
        external onlyApprovedInstitution
    {
        require(credentialId != bytes32(0), "Invalid credential ID");
        require(bytes(studentId).length > 0, "Student reference required");
        require(bytes(degree).length > 0, "Credential title required");
        require(!exists[credentialId], "Credential already issued");

        exists[credentialId] = true;
        credentials[credentialId] = Credential(studentId, degree, true, msg.sender);
        emit CredentialIssued(credentialId, msg.sender, studentId);
    }

    function revokeCredential(bytes32 credentialId) external onlyApprovedInstitution {
        require(exists[credentialId], "Credential not found");
        Credential storage credential = credentials[credentialId];
        require(credential.issuer == msg.sender, "Not the credential issuer");
        require(credential.isValid, "Already revoked");

        credential.isValid = false;
        emit CredentialRevoked(credentialId, msg.sender);
    }

    function verifyCredential(bytes32 credentialId)
        external view
        returns (bool isValid, string memory studentId, string memory degree, address issuer)
    {
        if (!exists[credentialId]) {
            return (false, "", "", address(0));
        }
        Credential storage credential = credentials[credentialId];
        return (credential.isValid, credential.studentId, credential.degree, credential.issuer);
    }

    function certifyVerification(bytes32 credentialId, uint256 maxFee)
        external payable nonReentrant
    {
        uint256 fee = verificationFee;
        require(fee <= maxFee, "Fee is above your limit");
        require(msg.value == fee, "Send the exact fee");
        require(exists[credentialId], "Credential not found");

        emit VerificationCertified(
            credentialId, msg.sender, credentials[credentialId].isValid, fee
        );

        if (fee > 0) {
            (bool ok, ) = payable(admin).call{value: fee}("");
            require(ok, "Fee transfer failed");
        }
    }
}
