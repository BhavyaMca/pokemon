import React, { useState, useEffect } from 'react';
import { BrowserProvider, Contract } from 'ethers';
import { Wallet, PlusCircle, CheckCircle2, AlertCircle, Clock, Loader2, RefreshCw } from 'lucide-react';

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || "";

const CONTRACT_ABI = [
  "function admin() view returns (address)",
  "function pollCount() view returns (uint256)",
  "function createPoll(string _question, string[] _options, uint256 _durationInMinutes)",
  "function vote(uint256 _pollId, uint256 _optionId)",
  "function getPoll(uint256 _pollId) view returns (tuple(uint256 id, string question, uint256 optionCount, uint256 deadline, address creator, bool exists))",
  "function getOptions(uint256 _pollId) view returns (tuple(uint256 id, string name, uint256 voteCount)[])",
  "function hasVoted(uint256 pollId, address userAddress) view returns (bool)"
];

function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState("");
  const [contract, setContract] = useState(null);
  
  const [admin, setAdmin] = useState("");
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form State
  const [newQuestion, setNewQuestion] = useState("");
  const [newOptions, setNewOptions] = useState(""); // comma separated
  const [newDuration, setNewDuration] = useState("60"); // minutes

  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', () => window.location.reload());
    }
    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      }
    }
  }, []);

  const handleAccountsChanged = async (accounts) => {
    if (accounts.length > 0) {
      setAccount(accounts[0]);
      setupContract(accounts[0]);
    } else {
      setAccount("");
      setSigner(null);
      setContract(null);
    }
  };

  const connectWallet = async () => {
    if (!window.ethereum) return alert("Please install MetaMask!");
    try {
      const browserProvider = new BrowserProvider(window.ethereum);
      await browserProvider.send("eth_requestAccounts", []);
      const _signer = await browserProvider.getSigner();
      const address = await _signer.getAddress();
      
      setProvider(browserProvider);
      setSigner(_signer);
      setAccount(address);
      
      if (CONTRACT_ADDRESS) {
        const _contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, _signer);
        setContract(_contract);
        
        const adminAddress = await _contract.admin();
        setAdmin(adminAddress.toLowerCase());
        
        fetchPolls(_contract, address);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPolls = async (_contract = contract, userAddr = account) => {
    if (!_contract) return;
    setLoading(true);
    try {
      const count = await _contract.pollCount();
      const fetchedPolls = [];
      
      for (let i = 1; i <= count; i++) {
        const p = await _contract.getPoll(i);
        const opts = await _contract.getOptions(i);
        let voted = false;
        if (userAddr) voted = await _contract.hasVoted(i, userAddr);
        
        // Calculate totals
        let totalVotes = 0n;
        opts.forEach(o => totalVotes += o.voteCount);

        fetchedPolls.push({
          id: p.id,
          question: p.question,
          deadline: Number(p.deadline),
          hasVoted: voted,
          totalVotes: Number(totalVotes),
          options: opts.map(o => ({
            id: Number(o.id),
            name: o.name,
            voteCount: Number(o.voteCount),
            percentage: totalVotes > 0n ? Number((o.voteCount * 100n) / totalVotes) : 0
          }))
        });
      }
      setPolls(fetchedPolls.reverse()); // newest first
    } catch (err) {
      console.error("Error fetching polls:", err);
    }
    setLoading(false);
  };

  const createPoll = async (e) => {
    e.preventDefault();
    if (!contract) return;
    const optArray = newOptions.split(',').map(s => s.trim()).filter(s => s);
    if (optArray.length < 2) return alert("Provide at least 2 options.");
    
    try {
      const tx = await contract.createPoll(newQuestion, optArray, newDuration);
      setLoading(true);
      await tx.wait();
      setNewQuestion("");
      setNewOptions("");
      fetchPolls();
    } catch (err) {
      console.error(err);
      alert("Error creating poll");
      setLoading(false);
    }
  };

  const castVote = async (pollId, optionId) => {
    if (!contract) return;
    try {
      const tx = await contract.vote(pollId, optionId);
      setLoading(true);
      await tx.wait();
      fetchPolls();
    } catch (err) {
      console.error(err);
      alert("Error casting vote");
      setLoading(false);
    }
  };

  const isPollActive = (deadline) => Date.now() / 1000 < deadline;

  if (!CONTRACT_ADDRESS) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-xl text-center space-y-6 glass-panel p-10">
          <AlertCircle className="w-16 h-16 text-primary mx-auto animate-pulse-slow" />
          <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">Setup Required</h1>
          <p className="text-slate-300 text-lg">
            Smart contract address not found. Please deploy <code>Voting.sol</code> using Remix IDE and create a <code>.env</code> file at the root:
          </p>
          <div className="bg-black/50 p-4 rounded-xl text-left font-mono text-sm border border-white/10 text-emerald-400">
            VITE_CONTRACT_ADDRESS=0xYourDeployedAddress
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 md:p-12 max-w-5xl mx-auto space-y-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-center gap-6 glass-panel p-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/20">
            <CheckCircle2 className="text-white w-7 h-7" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Votex</h1>
            <p className="text-sm font-medium text-slate-400 uppercase tracking-widest text-primary/80">Decentralized Voting</p>
          </div>
        </div>
        
        {account ? (
          <div className="flex items-center gap-4">
            <div className="bg-black/30 border border-white/5 px-4 py-2 rounded-xl flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-mono text-sm text-slate-300">{account.slice(0,6)}...{account.slice(-4)}</span>
            </div>
            {admin === account.toLowerCase() && (
              <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-xs font-bold px-3 py-1 rounded-full text-white shadow-lg">ADMIN</span>
            )}
            <button onClick={() => fetchPolls()} className="p-2 hover:bg-white/5 rounded-lg transition">
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        ) : (
          <button onClick={connectWallet} className="btn-primary">
            <Wallet className="w-5 h-5" /> Connect Wallet
          </button>
        )}
      </header>

      {/* Main Content */}
      {account && (
        <div className="grid md:grid-cols-3 gap-8 items-start">
          
          {/* Admin Panel */}
          {admin === account.toLowerCase() && (
            <div className="md:col-span-1 glass-panel p-6 space-y-6">
              <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                <PlusCircle className="text-primary w-6 h-6" />
                <h2 className="text-xl font-bold">Create Poll</h2>
              </div>
              <form onSubmit={createPoll} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">Question</label>
                  <input type="text" className="input-field" value={newQuestion} onChange={e => setNewQuestion(e.target.value)} placeholder="E.g., Favorite Web3 Network?" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">Options (Comma separated)</label>
                  <input type="text" className="input-field" value={newOptions} onChange={e => setNewOptions(e.target.value)} placeholder="Ethereum, Polygon, Solana" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">Duration (Minutes)</label>
                  <input type="number" className="input-field" value={newDuration} onChange={e => setNewDuration(e.target.value)} min="1" required />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full mt-4">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Deploy Poll"}
                </button>
              </form>
            </div>
          )}

          {/* Polls Feed */}
          <div className={`space-y-6 ${admin === account.toLowerCase() ? 'md:col-span-2' : 'md:col-span-3'}`}>
            <h2 className="text-2xl font-bold border-b border-white/10 pb-4 flex items-center justify-between">
              Active Polls
              <span className="text-sm font-medium bg-white/5 py-1 px-3 rounded-full">{polls.length} Total</span>
            </h2>
            
            {polls.length === 0 && !loading && (
              <div className="text-center py-12 text-slate-500 border border-dashed border-white/10 rounded-2xl">
                No polls available right now.
              </div>
            )}

            {polls.map(poll => {
              const active = isPollActive(poll.deadline);
              return (
                <div key={poll.id} className="glass-panel p-6 md:p-8 space-y-6 hover:border-primary/30 transition-colors duration-500 relative overflow-hidden group">
                  {/* Decorative Gradient Background */}
                  <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-all duration-700" />
                  
                  <div className="flex justify-between items-start gap-4">
                    <h3 className="text-2xl font-semibold leading-tight">{poll.question}</h3>
                    <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-md ${active ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'}`}>
                      {active ? <Clock className="w-3 h-3" /> : null}
                      {active ? "ACTIVE" : "ENDED"}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {poll.options.map(opt => (
                      <div key={opt.id} className="relative z-10 group/item">
                        <button 
                          onClick={() => castVote(poll.id, opt.id)}
                          disabled={!active || poll.hasVoted || loading}
                          className={`w-full text-left p-4 rounded-xl border transition-all duration-300 relative overflow-hidden flex justify-between items-center z-10 
                            ${poll.hasVoted ? 'border-white/10 bg-black/40' : 
                              active ? 'border-white/10 hover:border-primary/50 hover:bg-white/5 cursor-pointer' : 'border-white/5 bg-black/20 opacity-70'}`}
                        >
                          <span className="font-medium">{opt.name}</span>
                          <span className="text-sm font-bold text-slate-400">{opt.percentage}%</span>
                          
                          {/* Percentage Progress Bar Background inside button */}
                          <div 
                            className={`absolute left-0 top-0 bottom-0 -z-10 transition-all duration-1000 ease-out 
                              ${poll.hasVoted ? 'bg-primary/20' : 'bg-white/5 group-hover/item:bg-primary/10'}`}
                            style={{ width: `${opt.percentage}%` }}
                          />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-sm text-slate-500 border-t border-white/5 pt-4 mt-2">
                    <span>{poll.totalVotes} total votes</span>
                    <span>Deadline: {new Date(poll.deadline * 1000).toLocaleString()}</span>
                  </div>

                  {poll.hasVoted && (
                    <div className="absolute bottom-4 right-6 text-emerald-400 flex items-center gap-1 text-sm font-semibold opacity-80 backdrop-blur-md bg-black/40 px-3 py-1 rounded-full">
                      <CheckCircle2 className="w-4 h-4" /> Voted
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
