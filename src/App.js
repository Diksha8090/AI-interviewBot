import React, { useState, useEffect, useRef, useReducer } from 'react';
import { Upload, Send, Clock, Mail, Phone, Award, Search, ArrowLeft, Play, Pause, Sparkles, CheckCircle, XCircle, Zap, Brain, BarChart3, AlertCircle, FileText, TrendingUp } from 'lucide-react';
import * as mammoth from 'mammoth';

// Redux-like reducer for state management
const initialState = {
  candidates: [],
  currentCandidate: null,
  messages: [],
  error: null
};

const reducer = (state, action) => {
  switch (action.type) {
    case 'SET_CANDIDATES':
      return { ...state, candidates: action.payload };
    case 'SET_CURRENT_CANDIDATE':
      return { ...state, currentCandidate: action.payload };
    case 'ADD_MESSAGE':
      return { ...state, messages: [...state.messages, action.payload] };
    case 'SET_MESSAGES':
      return { ...state, messages: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    case 'ADD_CANDIDATE':
      return { ...state, candidates: [...state.candidates, action.payload] };
    case 'UPDATE_CANDIDATE':
      return {
        ...state,
        candidates: state.candidates.map(c => 
          c.id === action.payload.id ? action.payload : c
        ),
        currentCandidate: action.payload
      };
    case 'RESET_INTERVIEW':
      return {
        ...state,
        currentCandidate: null,
        messages: [],
        error: null
      };
    default:
      return state;
  }
};

const generateQuestion = (difficulty, questionNumber) => {
  const questions = {
    easy: [
      "What is the difference between var, let, and const in JavaScript?",
      "Explain the Virtual DOM in React and why it's useful."
    ],
    medium: [
      "How does Redux manage state in a React application? Explain the flow.",
      "What are React Hooks? Explain useState and useEffect with examples."
    ],
    hard: [
      "Explain how you would implement authentication and authorization in a full-stack application.",
      "Design a scalable REST API for an e-commerce platform. What considerations would you make?"
    ]
  };
  return questions[difficulty][questionNumber % 2];
};

const scoreAnswer = (answer, difficulty) => {
  if (!answer || answer.trim().length < 10) return 0;
  const baseScore = {
    easy: { min: 6, max: 10 },
    medium: { min: 5, max: 10 },
    hard: { min: 4, max: 10 }
  }[difficulty];
  const wordCount = answer.trim().split(/\s+/).length;
  const lengthScore = Math.min(wordCount / 20, 1);
  return Math.round(baseScore.min + (baseScore.max - baseScore.min) * lengthScore);
};

const ParticleBackground = () => {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none">
      {[...Array(20)].map((_, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-gradient-to-r from-indigo-400 to-purple-400 opacity-20 animate-float"
          style={{
            width: Math.random() * 100 + 50 + 'px',
            height: Math.random() * 100 + 50 + 'px',
            left: Math.random() * 100 + '%',
            top: Math.random() * 100 + '%',
            animationDelay: Math.random() * 5 + 's',
            animationDuration: Math.random() * 10 + 10 + 's'
          }}
        />
      ))}
    </div>
  );
};

const ErrorAlert = ({ error, onClose }) => {
  if (!error) return null;
  
  return (
    <div className="fixed top-4 right-4 z-50 max-w-md animate-in slide-in-from-top-4">
      <div className="bg-red-500 border-2 border-red-600 rounded-xl p-4 text-white shadow-2xl flex items-start gap-3">
        <AlertCircle className="h-6 w-6 flex-shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="font-medium">{error}</p>
        </div>
        <button
          onClick={onClose}
          className="text-white hover:text-red-100 flex-shrink-0"
        >
          <XCircle className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

const App = () => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [activeTab, setActiveTab] = useState('interviewee');
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [timeLeft, setTimeLeft] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [showWelcomeBack, setShowWelcomeBack] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const timerRef = useRef(null);
  const chatEndRef = useRef(null);

  // Load data from localStorage (Redux-persist alternative)
  useEffect(() => {
    try {
      const saved = localStorage.getItem('crispInterviewData');
      if (saved) {
        const data = JSON.parse(saved);
        dispatch({ type: 'SET_CANDIDATES', payload: data.candidates || [] });
        dispatch({ type: 'SET_CURRENT_CANDIDATE', payload: data.currentCandidate });
        dispatch({ type: 'SET_MESSAGES', payload: data.messages || [] });
        
        if (data.currentCandidate && !data.currentCandidate.completed) {
          setShowWelcomeBack(true);
        }
      }
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load saved data' });
    }
  }, []);

  // Save data to localStorage
  useEffect(() => {
    try {
      const data = {
        candidates: state.candidates,
        currentCandidate: state.currentCandidate,
        messages: state.messages
      };
      localStorage.setItem('crispInterviewData', JSON.stringify(data));
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to save data' });
    }
  }, [state.candidates, state.currentCandidate, state.messages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.messages]);

  useEffect(() => {
    if (timeLeft !== null && timeLeft > 0 && !isPaused) {
      timerRef.current = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
    } else if (timeLeft === 0) {
      handleSubmitAnswer(true);
    }
    return () => clearTimeout(timerRef.current);
  }, [timeLeft, isPaused]);

  useEffect(() => {
    if (state.error) {
      const timer = setTimeout(() => {
        dispatch({ type: 'CLEAR_ERROR' });
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [state.error]);

  const extractTextFromPDF = async (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target.result;
        if (!text || text.trim().length === 0) {
          reject(new Error('PDF file is empty or unreadable'));
        }
        resolve(text);
      };
      reader.onerror = () => reject(new Error('Failed to read PDF file'));
      reader.readAsText(file);
    });
  };

  const extractTextFromDOCX = async (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const result = await mammoth.extractRawText({ arrayBuffer: e.target.result });
          if (!result.value || result.value.trim().length === 0) {
            reject(new Error('DOCX file is empty'));
          }
          resolve(result.value);
        } catch (error) {
          reject(new Error('Failed to extract DOCX'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  };

  const extractInfo = (text) => {
    const emailRegex = /[\w.-]+@[\w.-]+\.\w+/;
    const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
    const lines = text.split('\n').filter(l => l.trim());
    return {
      name: lines[0]?.trim() || '',
      email: text.match(emailRegex)?.[0] || '',
      phone: text.match(phoneRegex)?.[0] || ''
    };
  };

  const validateEmail = (email) => {
    const emailRegex = /^[\w.-]+@[\w.-]+\.\w+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone) => {
    const phoneRegex = /^(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}$/;
    return phoneRegex.test(phone);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.pdf') && !file.name.endsWith('.docx')) {
      dispatch({ 
        type: 'SET_ERROR', 
        payload: 'Invalid file format! Please upload PDF or DOCX.' 
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      dispatch({ 
        type: 'SET_ERROR', 
        payload: 'File too large! Maximum size is 5MB.' 
      });
      return;
    }

    try {
      let text = '';
      if (file.name.endsWith('.pdf')) {
        text = await extractTextFromPDF(file);
      } else {
        text = await extractTextFromDOCX(file);
      }

      const info = extractInfo(text);
      const candidate = {
        id: Date.now(),
        name: info.name,
        email: info.email,
        phone: info.phone,
        answers: [],
        currentQuestion: 0,
        score: 0,
        completed: false,
        startTime: new Date().toISOString()
      };

      dispatch({ type: 'SET_CURRENT_CANDIDATE', payload: candidate });
      setIsTyping(true);
      
      setTimeout(() => {
        setIsTyping(false);
        dispatch({ 
          type: 'ADD_MESSAGE', 
          payload: {
            type: 'bot',
            text: `Hello! 👋 Resume processed successfully.\n\n${info.name ? `✅ Name: ${info.name}` : '❌ Name: Not found'}\n${info.email ? `✅ Email: ${info.email}` : '❌ Email: Not found'}\n${info.phone ? `✅ Phone: ${info.phone}` : '❌ Phone: Not found'}`
          }
        });

        setTimeout(() => {
          setIsTyping(true);
          setTimeout(() => {
            setIsTyping(false);
            if (!info.name) {
              dispatch({ 
                type: 'ADD_MESSAGE', 
                payload: { type: 'bot', text: "Please enter your full name:" }
              });
            } else if (!info.email) {
              dispatch({ 
                type: 'ADD_MESSAGE', 
                payload: { type: 'bot', text: "Please enter your email:" }
              });
            } else if (!info.phone) {
              dispatch({ 
                type: 'ADD_MESSAGE', 
                payload: { type: 'bot', text: "Please enter your phone number:" }
              });
            } else {
              startInterview(candidate);
            }
          }, 800);
        }, 1000);
      }, 1000);
    } catch (error) {
      dispatch({ 
        type: 'SET_ERROR', 
        payload: `Failed to process: ${error.message}` 
      });
    }
  };

  const startInterview = (candidate) => {
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      dispatch({ 
        type: 'ADD_MESSAGE', 
        payload: { 
          type: 'bot', 
          text: "🎉 Perfect! Let's begin the interview!\n\n📝 Structure:\n• 2 Easy (20s each)\n• 2 Medium (60s each)\n• 2 Hard (120s each)\n\nGood luck! 🚀" 
        }
      });
      setTimeout(() => askNextQuestion(candidate), 2000);
    }, 1000);
  };

  const askNextQuestion = (candidate) => {
    const questionIndex = candidate.currentQuestion;
    if (questionIndex >= 6) {
      finishInterview(candidate);
      return;
    }

    let difficulty, time;
    if (questionIndex < 2) {
      difficulty = 'easy';
      time = 20;
    } else if (questionIndex < 4) {
      difficulty = 'medium';
      time = 60;
    } else {
      difficulty = 'hard';
      time = 120;
    }

    const question = generateQuestion(difficulty, questionIndex);
    
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      dispatch({ 
        type: 'ADD_MESSAGE', 
        payload: { 
          type: 'bot', 
          text: `📌 Question ${questionIndex + 1}/6 (${difficulty.toUpperCase()})\n⏰ ${time}s\n\n${question}`,
          difficulty,
          questionNumber: questionIndex + 1
        }
      });
      setTimeLeft(time);
      dispatch({ 
        type: 'SET_CURRENT_CANDIDATE', 
        payload: { ...candidate, currentDifficulty: difficulty }
      });
    }, 1000);
  };

  const handleSubmitAnswer = (autoSubmit = false) => {
    if (!state.currentCandidate) return;

    const answer = autoSubmit ? (currentAnswer || 'No answer') : currentAnswer;
    const difficulty = state.currentCandidate.currentDifficulty;
    const score = scoreAnswer(answer, difficulty);

    const updatedAnswers = [...state.currentCandidate.answers, {
      question: state.messages[state.messages.length - 1].text,
      answer,
      difficulty,
      score,
      timeUsed: autoSubmit
    }];

    const updatedCandidate = {
      ...state.currentCandidate,
      answers: updatedAnswers,
      currentQuestion: state.currentCandidate.currentQuestion + 1,
      score: state.currentCandidate.score + score
    };

    dispatch({ type: 'UPDATE_CANDIDATE', payload: updatedCandidate });
    dispatch({ type: 'ADD_MESSAGE', payload: { type: 'user', text: answer } });
    
    if (autoSubmit) {
      setIsTyping(true);
      setTimeout(() => {
        setIsTyping(false);
        dispatch({ 
          type: 'ADD_MESSAGE', 
          payload: { type: 'bot', text: "⏰ Time's up! Next question..." }
        });
        setTimeout(() => askNextQuestion(updatedCandidate), 1500);
      }, 800);
    } else {
      setTimeout(() => askNextQuestion(updatedCandidate), 1500);
    }

    setCurrentAnswer('');
    setTimeLeft(null);
  };

  const finishInterview = (candidate) => {
    const totalScore = candidate.score;
    const maxScore = 60;
    const percentage = Math.round((totalScore / maxScore) * 100);
    
    let summary = '';
    if (percentage >= 80) {
      summary = '🌟 Excellent! Strong full-stack knowledge.';
    } else if (percentage >= 60) {
      summary = '👍 Good performance with room for growth.';
    } else if (percentage >= 40) {
      summary = '📚 Average. Needs more practice.';
    } else {
      summary = '💪 Below average. Improvement needed.';
    }

    const completedCandidate = {
      ...candidate,
      completed: true,
      finalScore: totalScore,
      maxScore,
      percentage,
      summary,
      endTime: new Date().toISOString()
    };

    dispatch({ type: 'ADD_CANDIDATE', payload: completedCandidate });
    dispatch({ type: 'SET_CURRENT_CANDIDATE', payload: completedCandidate });
    
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      dispatch({ 
        type: 'ADD_MESSAGE', 
        payload: { 
          type: 'bot', 
          text: `🎊 Interview Complete!\n\n🏆 Score: ${totalScore}/${maxScore} (${percentage}%)\n\n${summary}\n\n✨ Thank you!`
        }
      });
    }, 1500);
  };

  const handleUserInput = (text) => {
    if (!state.currentCandidate) return;

    dispatch({ type: 'ADD_MESSAGE', payload: { type: 'user', text } });

    if (!state.currentCandidate.name) {
      if (!text.trim() || text.trim().length < 2) {
        dispatch({ type: 'SET_ERROR', payload: 'Name must be at least 2 characters' });
        return;
      }
      const updated = { ...state.currentCandidate, name: text };
      dispatch({ type: 'SET_CURRENT_CANDIDATE', payload: updated });
      setIsTyping(true);
      setTimeout(() => {
        setIsTyping(false);
        if (!updated.email) {
          dispatch({ 
            type: 'ADD_MESSAGE', 
            payload: { type: 'bot', text: "Thanks! 📧 Enter email:" }
          });
        } else if (!updated.phone) {
          dispatch({ 
            type: 'ADD_MESSAGE', 
            payload: { type: 'bot', text: "Thanks! 📱 Enter phone:" }
          });
        } else {
          startInterview(updated);
        }
      }, 800);
    } else if (!state.currentCandidate.email) {
      if (!validateEmail(text)) {
        dispatch({ type: 'SET_ERROR', payload: 'Invalid email address' });
        return;
      }
      const updated = { ...state.currentCandidate, email: text };
      dispatch({ type: 'SET_CURRENT_CANDIDATE', payload: updated });
      setIsTyping(true);
      setTimeout(() => {
        setIsTyping(false);
        if (!updated.phone) {
          dispatch({ 
            type: 'ADD_MESSAGE', 
            payload: { type: 'bot', text: "Great! 📱 Enter phone:" }
          });
        } else {
          startInterview(updated);
        }
      }, 800);
    } else if (!state.currentCandidate.phone) {
      if (!validatePhone(text)) {
        dispatch({ type: 'SET_ERROR', payload: 'Invalid phone number' });
        return;
      }
      const updated = { ...state.currentCandidate, phone: text };
      dispatch({ type: 'SET_CURRENT_CANDIDATE', payload: updated });
      startInterview(updated);
    }
  };

  const handleSendMessage = () => {
    if (!currentAnswer.trim()) {
      dispatch({ type: 'SET_ERROR', payload: 'Please enter an answer' });
      return;
    }
    if (timeLeft !== null) {
      handleSubmitAnswer();
    } else {
      handleUserInput(currentAnswer);
      setCurrentAnswer('');
    }
  };

  const filteredCandidates = state.candidates
    .filter(c => c.completed)
    .filter(c => 
      c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.email?.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => b.finalScore - a.finalScore);

  const selectedCandidate = state.candidates.find(c => c.id === selectedCandidateId);

  const getTimerColor = () => {
    if (timeLeft === null) return '';
    const total = state.currentCandidate?.currentDifficulty === 'easy' ? 20 : state.currentCandidate?.currentDifficulty === 'medium' ? 60 : 120;
    const percentage = timeLeft / total;
    if (percentage > 0.5) return 'from-green-400 to-emerald-500';
    if (percentage > 0.2) return 'from-yellow-400 to-orange-500';
    return 'from-red-400 to-pink-500';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative overflow-hidden">
      <ParticleBackground />
      <ErrorAlert error={state.error} onClose={() => dispatch({ type: 'CLEAR_ERROR' })} />
      
      <style>{`
        @keyframes float {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(20px, 20px) scale(1.1); }
        }
        .animate-float {
          animation: float linear infinite;
        }
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .animate-gradient {
          background-size: 200% 200%;
          animation: gradient 3s ease infinite;
        }
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(139, 92, 246, 0.5); }
          50% { box-shadow: 0 0 40px rgba(139, 92, 246, 0.8); }
        }
        .animate-pulse-glow {
          animation: pulse-glow 2s ease-in-out infinite;
        }
      `}</style>

      {showWelcomeBack && (
        <div className="fixed inset-0 bg-black bg-opacity-70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl p-8 max-w-md shadow-2xl animate-pulse-glow">
            <div className="text-center mb-6">
              <Sparkles className="w-16 h-16 mx-auto mb-4 text-yellow-300" />
              <h2 className="text-3xl font-bold mb-2 text-white">Welcome Back!</h2>
              <p className="text-indigo-100">Unfinished session found. Continue?</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowWelcomeBack(false)}
                className="flex-1 bg-white text-indigo-600 px-6 py-3 rounded-xl hover:bg-indigo-50 transition-all font-bold shadow-lg transform hover:scale-105"
              >
                Continue 🚀
              </button>
              <button
                onClick={() => {
                  dispatch({ type: 'RESET_INTERVIEW' });
                  setShowWelcomeBack(false);
                }}
                className="flex-1 bg-indigo-800 text-white px-6 py-3 rounded-xl hover:bg-indigo-900 transition-all font-bold shadow-lg transform hover:scale-105"
              >
                Start New
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="container mx-auto p-4 max-w-7xl relative z-10">
        <div className="text-center mb-6">
          <h1 className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 mb-2 animate-gradient">
            Crisp AI Interview
          </h1>
          <p className="text-indigo-200 text-lg">Next-Gen Talent Assessment</p>
        </div>

        <div className="bg-white bg-opacity-10 backdrop-blur-lg rounded-3xl shadow-2xl overflow-hidden border border-white border-opacity-20">
          <div className="flex border-b border-white border-opacity-20">
            <button
              onClick={() => setActiveTab('interviewee')}
              className={`flex-1 px-6 py-5 font-bold transition-all duration-300 flex items-center justify-center gap-2 ${
                activeTab === 'interviewee'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                  : 'bg-transparent text-indigo-200 hover:bg-white hover:bg-opacity-10'
              }`}
            >
              <Brain className="w-5 h-5" />
              Interviewee
            </button>
            <button
              onClick={() => setActiveTab('interviewer')}
              className={`flex-1 px-6 py-5 font-bold transition-all duration-300 flex items-center justify-center gap-2 ${
                activeTab === 'interviewer'
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg'
                  : 'bg-transparent text-indigo-200 hover:bg-white hover:bg-opacity-10'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              Dashboard
            </button>
          </div>

          {activeTab === 'interviewee' && (
            <div className="h-[calc(100vh-250px)] flex flex-col">
              {!state.currentCandidate ? (
                <div className="flex-1 flex items-center justify-center p-8">
                  <div className="text-center max-w-md">
                    <div className="mb-8 relative">
                      <div className="w-32 h-32 mx-auto bg-gradient-to-r from-cyan-400 to-purple-600 rounded-full flex items-center justify-center animate-pulse-glow">
                        <Upload className="w-16 h-16 text-white" />
                      </div>
                      <Sparkles className="absolute top-0 right-1/4 w-8 h-8 text-yellow-300 animate-bounce" />
                      <Zap className="absolute bottom-0 left-1/4 w-8 h-8 text-cyan-300 animate-bounce" style={{ animationDelay: '0.3s' }} />
                    </div>
                    <h2 className="text-4xl font-bold mb-4 text-white">Upload Resume</h2>
                    <p className="text-indigo-200 mb-8 text-lg">Start your AI interview</p>
                    <label className="inline-block bg-gradient-to-r from-cyan-500 to-purple-600 text-white px-10 py-4 rounded-2xl cursor-pointer hover:from-cyan-600 hover:to-purple-700 transition-all font-bold text-lg shadow-2xl transform hover:scale-105">
                      Choose File ✨
                      <input
                        type="file"
                        accept=".pdf,.docx"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <p className="text-indigo-300 text-sm mt-4">PDF & DOCX (Max 5MB)</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {state.messages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[75%] p-5 rounded-2xl shadow-lg transform transition-all hover:scale-[1.02] ${
                            msg.type === 'user'
                              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white'
                              : 'bg-white bg-opacity-90 backdrop-blur text-gray-800'
                          }`}
                        >
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                        </div>
                      </div>
                    ))}
                    {isTyping && (
                      <div className="flex justify-start">
                        <div className="bg-white bg-opacity-90 backdrop-blur p-5 rounded-2xl shadow-lg">
                          <div className="flex gap-2">
                            <div className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce"></div>
                            <div className="w-3 h-3 bg-purple-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                            <div className="w-3 h-3 bg-pink-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {timeLeft !== null && (
                    <div className={`px-6 py-4 bg-gradient-to-r ${getTimerColor()} border-t border-white border-opacity-20`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Clock className="w-8 h-8 text-white animate-pulse" />
                          <div>
                            <p className="text-white text-sm font-medium opacity-90">Time Remaining</p>
                            <p className="font-bold text-white text-2xl">
                              {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => setIsPaused(!isPaused)}
                          className="flex items-center gap-2 px-6 py-3 bg-white bg-opacity-20 backdrop-blur text-white rounded-xl hover:bg-opacity-30 transition-all font-bold shadow-lg transform hover:scale-105"
                        >
                          {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                          {isPaused ? 'Resume' : 'Pause'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="p-4 border-t border-white border-opacity-20 bg-white bg-opacity-5">
                    <div className="flex gap-3">
                      <input
                        type="text"
                        value={currentAnswer}
                        onChange={(e) => setCurrentAnswer(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                        placeholder="Type your answer..."
                        className="flex-1 px-6 py-4 bg-white bg-opacity-10 backdrop-blur border-2 border-white border-opacity-20 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-indigo-300 font-medium"
                        disabled={state.currentCandidate?.completed}
                      />
                      <button
                        onClick={handleSendMessage}
                        disabled={!currentAnswer.trim() || state.currentCandidate?.completed}
                        className="bg-gradient-to-r from-cyan-500 to-purple-600 text-white px-8 py-4 rounded-2xl hover:from-cyan-600 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transition-all shadow-lg transform hover:scale-105 disabled:hover:scale-100"
                      >
                        <Send className="w-6 h-6" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'interviewer' && (
            <div className="p-6 min-h-[calc(100vh-250px)]">
              {!selectedCandidate ? (
                <>
                  <div className="mb-8">
                    <div className="relative">
                      <Search className="absolute left-4 top-4 w-6 h-6 text-indigo-300" />
                      <input
                        type="text"
                        placeholder="Search candidates..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-14 pr-6 py-4 bg-white bg-opacity-10 backdrop-blur border-2 border-white border-opacity-20 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-indigo-300 font-medium text-lg"
                      />
                    </div>
                  </div>

                  <div className="grid gap-6">
                    {filteredCandidates.length === 0 ? (
                      <div className="text-center py-20">
                        <Award className="w-32 h-32 mx-auto mb-6 text-indigo-300 opacity-50" />
                        <p className="text-2xl text-indigo-200 font-medium">No completed interviews</p>
                      </div>
                    ) : (
                      filteredCandidates.map((candidate, idx) => (
                        <div
                          key={candidate.id}
                          onClick={() => setSelectedCandidateId(candidate.id)}
                          className="bg-gradient-to-r from-white/10 to-white/5 backdrop-blur border-2 border-white border-opacity-20 rounded-2xl p-6 hover:shadow-2xl hover:shadow-purple-500/30 transition-all cursor-pointer transform hover:scale-[1.02]"
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-3">
                                <div className="w-12 h-12 bg-gradient-to-r from-cyan-400 to-purple-600 rounded-full flex items-center justify-center font-bold text-white text-xl">
                                  #{idx + 1}
                                </div>
                                <div>
                                  <h3 className="text-2xl font-bold text-white">{candidate.name}</h3>
                                </div>
                              </div>
                              <div className="space-y-2 text-indigo-200">
                                <div className="flex items-center gap-2">
                                  <Mail className="w-4 h-4 text-cyan-400" />
                                  <span>{candidate.email}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Phone className="w-4 h-4 text-purple-400" />
                                  <span>{candidate.phone}</span>
                                </div>
                              </div>
                              <p className="mt-4 text-indigo-100 bg-white bg-opacity-10 rounded-lg p-3">{candidate.summary}</p>
                            </div>
                            <div className="text-right">
                              <div className="bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl p-6 shadow-lg">
                                <div className="text-5xl font-bold text-white">
                                  {candidate.percentage}%
                                </div>
                                <div className="text-sm text-white opacity-90 mt-2">
                                  {candidate.finalScore}/{candidate.maxScore}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div>
                  <button
                    onClick={() => setSelectedCandidateId(null)}
                    className="mb-6 flex items-center gap-2 text-cyan-300 hover:text-cyan-200 font-bold text-lg"
                  >
                    <ArrowLeft className="w-5 h-5" />
                    Back
                  </button>

                  <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white rounded-2xl p-8 mb-6 shadow-2xl">
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h2 className="text-4xl font-bold mb-2">{selectedCandidate.name}</h2>
                      </div>
                      <div className="bg-white bg-opacity-20 rounded-xl p-4 backdrop-blur text-center">
                        <Award className="w-12 h-12 mx-auto mb-2" />
                        <div className="text-3xl font-bold">{selectedCandidate.percentage}%</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-white bg-opacity-10 backdrop-blur rounded-xl p-4">
                        <Mail className="w-6 h-6 mb-2 text-cyan-300" />
                        <p className="text-indigo-100 text-sm">Email</p>
                        <p className="font-bold">{selectedCandidate.email}</p>
                      </div>
                      <div className="bg-white bg-opacity-10 backdrop-blur rounded-xl p-4">
                        <Phone className="w-6 h-6 mb-2 text-purple-300" />
                        <p className="text-indigo-100 text-sm">Phone</p>
                        <p className="font-bold">{selectedCandidate.phone}</p>
                      </div>
                      <div className="bg-white bg-opacity-10 backdrop-blur rounded-xl p-4">
                        <TrendingUp className="w-6 h-6 mb-2 text-yellow-300" />
                        <p className="text-indigo-100 text-sm">Score</p>
                        <p className="font-bold text-2xl">{selectedCandidate.finalScore}/{selectedCandidate.maxScore}</p>
                      </div>
                    </div>
                    <div className="mt-6 bg-white bg-opacity-10 backdrop-blur rounded-xl p-4">
                      <p className="text-indigo-100 text-sm mb-2">Summary</p>
                      <p className="font-medium text-lg">{selectedCandidate.summary}</p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-6 h-6 text-yellow-300" />
                      Questions & Answers
                    </h3>
                    {selectedCandidate.answers.map((item, idx) => (
                      <div key={idx} className="bg-gradient-to-r from-white/10 to-white/5 backdrop-blur border-2 border-white border-opacity-20 rounded-2xl p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gradient-to-r from-cyan-400 to-purple-600 rounded-full flex items-center justify-center font-bold text-white">
                              {idx + 1}
                            </div>
                            <h4 className="font-bold text-white text-lg">Question {idx + 1}</h4>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`px-4 py-2 rounded-full text-xs font-bold ${
                              item.difficulty === 'easy' ? 'bg-green-500 text-white' :
                              item.difficulty === 'medium' ? 'bg-yellow-500 text-white' :
                              'bg-red-500 text-white'
                            }`}>
                              {item.difficulty.toUpperCase()}
                            </span>
                            {item.timeUsed ? (
                              <XCircle className="w-5 h-5 text-red-400" />
                            ) : (
                              <CheckCircle className="w-5 h-5 text-green-400" />
                            )}
                          </div>
                        </div>
                        <div className="mb-4">
                          <p className="text-indigo-200 text-sm mb-2">Question:</p>
                          <p className="text-white font-medium whitespace-pre-wrap">{item.question}</p>
                        </div>
                        <div className="bg-white bg-opacity-5 rounded-xl p-4 mb-4">
                          <p className="text-indigo-200 text-sm mb-2">Answer:</p>
                          <p className="text-white">{item.answer}</p>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-indigo-300 flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            {item.timeUsed ? 'Time expired' : 'On time'}
                          </span>
                          <div className="bg-gradient-to-r from-cyan-400 to-purple-600 rounded-lg px-6 py-2">
                            <span className="text-xl font-bold text-white">
                              Score: {item.score}/10
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;