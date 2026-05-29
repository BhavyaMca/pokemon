// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract Voting {
    address public admin;

    struct Option {
        uint id;
        string name;
        uint voteCount;
    }

    struct Poll {
        uint id;
        string question;
        uint optionCount;
        uint deadline;
        address creator;
        bool exists;
    }

    mapping(uint => Poll) public polls;
    // pollId => optionId => Option
    mapping(uint => mapping(uint => Option)) public pollOptions;
    // pollId => userAddress => bool
    mapping(uint => mapping(address => bool)) public hasVoted;

    uint public pollCount;

    event PollCreated(uint indexed pollId, string question, uint deadline, address creator);
    event Voted(uint indexed pollId, address indexed voter, uint optionId);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function createPoll(string memory _question, string[] memory _options, uint _durationInMinutes) public onlyAdmin {
        require(_options.length >= 2, "Need at least 2 options");
        
        pollCount++;
        uint deadline = block.timestamp + (_durationInMinutes * 1 minutes);
        
        polls[pollCount] = Poll(pollCount, _question, _options.length, deadline, msg.sender, true);
        
        for (uint i = 0; i < _options.length; i++) {
            pollOptions[pollCount][i] = Option(i, _options[i], 0);
        }

        emit PollCreated(pollCount, _question, deadline, msg.sender);
    }

    function vote(uint _pollId, uint _optionId) public {
        require(polls[_pollId].exists, "Poll does not exist");
        require(block.timestamp <= polls[_pollId].deadline, "Poll has ended");
        require(!hasVoted[_pollId][msg.sender], "Already voted in this poll");
        require(_optionId < polls[_pollId].optionCount, "Invalid option");

        hasVoted[_pollId][msg.sender] = true;
        pollOptions[_pollId][_optionId].voteCount++;

        emit Voted(_pollId, msg.sender, _optionId);
    }

    // Function to get a poll without returning the full struct directly inside frontend
    function getPoll(uint _pollId) public view returns (Poll memory) {
        return polls[_pollId];
    }

    function getOptions(uint _pollId) public view returns (Option[] memory) {
        uint count = polls[_pollId].optionCount;
        Option[] memory options = new Option[](count);
        for (uint i = 0; i < count; i++) {
            options[i] = pollOptions[_pollId][i];
        }
        return options;
    }
}
