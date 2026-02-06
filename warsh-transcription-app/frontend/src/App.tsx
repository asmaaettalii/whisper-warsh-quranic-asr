import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, Square, Upload, RefreshCw, BarChart3, ChevronRight, Settings, History, Volume2, AlertCircle, Download, FileAudio } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface TranscriptionResult {
    transcription: string;
    metrics: {
        rtf: number;
        duration: number;
        inference_time: number;
    };
}

function App() {
    const [isRecording, setIsRecording] = useState(false);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [result, setResult] = useState<TranscriptionResult | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [uploadedFile, setUploadedFile] = useState<File | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<number | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyzerRef = useRef<AnalyserNode | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    // Visualization Logic
    const startVisualization = (stream: MediaStream) => {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        const source = audioContextRef.current.createMediaStreamSource(stream);
        analyzerRef.current = audioContextRef.current.createAnalyser();
        analyzerRef.current.fftSize = 256;
        source.connect(analyzerRef.current);

        const bufferLength = analyzerRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const draw = () => {
            animationFrameRef.current = requestAnimationFrame(draw);
            analyzerRef.current?.getByteFrequencyData(dataArray);

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const barWidth = (canvas.width / bufferLength) * 2.5;
            let barHeight;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                barHeight = (dataArray[i] / 255) * canvas.height;
                ctx.fillStyle = `rgba(16, 185, 129, ${dataArray[i] / 255 + 0.2})`;
                ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
                x += barWidth + 1;
            }
        };
        draw();
    };

    const stopVisualization = () => {
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        if (audioContextRef.current) audioContextRef.current.close();
    };

    const startRecording = async () => {
        setError(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            chunksRef.current = [];

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            recorder.onstop = () => {
                const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
                setAudioUrl(URL.createObjectURL(audioBlob));
                stopVisualization();
            };

            recorder.start();
            setIsRecording(true);
            setRecordingTime(0);
            startVisualization(stream);

            timerRef.current = window.setInterval(() => {
                setRecordingTime((prev) => prev + 1);
            }, 1000);
        } catch (err) {
            setError('Microphone access denied or not available.');
            console.error(err);
        }
    };

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) clearInterval(timerRef.current);
        }
    }, [isRecording]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'Space') {
                e.preventDefault();
                if (isRecording) stopRecording();
                else startRecording();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isRecording, stopRecording]);

    const handleTranscribe = async () => {
        let blob: Blob | File | null = null;

        if (uploadedFile) {
            blob = uploadedFile;
        } else if (chunksRef.current.length > 0) {
            blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        }

        if (!blob) return;

        setIsLoading(true);
        setError(null);
        const formData = new FormData();
        formData.append('file', blob);

        try {
            const response = await fetch('/api/transcribe', {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ detail: 'Unknown server error' }));
                throw new Error(errorData.detail || `Server error: ${response.status}`);
            }

            const data = await response.json();
            setResult(data);
        } catch (err: any) {
            setError(`Transcription error: ${err.message || 'Please ensure the backend is running.'}`);
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setUploadedFile(file);
            setAudioUrl(URL.createObjectURL(file));
            setResult(null);
            setError(null);
            // Reset recording data
            chunksRef.current = [];
            setRecordingTime(0);
        }
    };

    const downloadAudio = () => {
        if (audioUrl) {
            const a = document.createElement('a');
            a.href = audioUrl;
            a.download = uploadedFile ? uploadedFile.name : `recitation_${new Date().getTime()}.webm`;
            a.click();
        }
    };

    const resetInput = () => {
        setAudioUrl(null);
        setUploadedFile(null);
        setResult(null);
        setError(null);
        chunksRef.current = [];
        setRecordingTime(0);
    };

    const formatTime = (s: number) => {
        const mins = Math.floor(s / 60);
        const secs = s % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="min-h-screen bg-[#020617] flex">
            {/* Side Navigation - "Rigorous" Workspace */}
            <nav className="w-20 bg-slate-900 border-r border-white/5 flex flex-col items-center py-8 gap-10">
                <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-emerald-500/20">
                    W
                </div>
                <div className="flex flex-col gap-6">
                    <NavIcon icon={<Mic size={20} />} active />
                    <NavIcon icon={<History size={20} />} />
                    <NavIcon icon={<BarChart3 size={20} />} />
                </div>
                <div className="mt-auto">
                    <NavIcon icon={<Settings size={20} />} />
                </div>
            </nav>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Top Header */}
                <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-slate-900/50 backdrop-blur-sm">
                    <h2 className="text-sm font-semibold uppercase tracking-widest text-slate-400">
                        Control Center / <span className="text-gold-gradient">Warsh Recitation v1.0</span>
                    </h2>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 rounded-full">
                            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            <span className="text-[10px] font-bold text-emerald-400 uppercase">System Ready</span>
                        </div>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 grid grid-cols-12 gap-8">
                    {/* Left Panel: Controls & Visualizer */}
                    <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
                        <div className="glass-panel rounded-3xl p-8 flex flex-col gap-8">
                            <div className="flex justify-between items-center">
                                <h3 className="text-lg font-bold flex items-center gap-2">
                                    <Volume2 size={20} className="text-emerald-400" />
                                    Live Audio Input
                                </h3>
                            </div>

                            {/* Enhanced Visualizer */}
                            <div className="relative bg-black/40 rounded-2xl p-4 border border-white/5">
                                <canvas
                                    ref={canvasRef}
                                    className="visualizer-canvas"
                                    width={400}
                                    height={80}
                                />
                                {!isRecording && !audioUrl && (
                                    <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-xs font-mono">
                                        IDLE_WAITING_FOR_INPUT
                                    </div>
                                )}
                            </div>

                            {/* Recording Controls */}
                            <div className="flex flex-col items-center gap-6">
                                <div className="flex items-center gap-8">
                                    {!uploadedFile && (
                                        <div className="flex flex-col items-center gap-2">
                                            <button
                                                onClick={isRecording ? stopRecording : startRecording}
                                                className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${isRecording
                                                    ? 'bg-red-500 shadow-xl shadow-red-500/30'
                                                    : 'bg-emerald-600 hover:bg-emerald-500 shadow-xl shadow-emerald-600/30'
                                                    }`}
                                            >
                                                {isRecording ? <Square fill="white" size={24} /> : <Mic fill="white" size={28} />}
                                            </button>
                                            <span className="text-xs font-mono text-slate-400 mt-2">
                                                {isRecording ? 'STOP_REC' : 'START_REC'}
                                            </span>
                                        </div>
                                    )}

                                    {!isRecording && (
                                        <div className="flex flex-col items-center gap-2">
                                            <label className="w-20 h-20 rounded-full bg-slate-800 hover:bg-slate-700 border border-white/10 flex items-center justify-center cursor-pointer transition-all shadow-xl">
                                                <Upload size={24} className="text-emerald-400" />
                                                <input type="file" accept="audio/*" className="hidden" onChange={handleFileUpload} />
                                            </label>
                                            <span className="text-xs font-mono text-slate-400 mt-2">UPLOAD_FILE</span>
                                        </div>
                                    )}
                                </div>

                                {recordingTime > 0 && (
                                    <div className="text-center">
                                        <span className="text-4xl font-mono font-bold tracking-tighter text-white">
                                            {formatTime(recordingTime)}
                                        </span>
                                        <p className="text-[10px] text-slate-500 mt-2 uppercase tracking-[0.3em] font-bold">
                                            Elapsed Recitation Time
                                        </p>
                                    </div>
                                )}

                                {uploadedFile && (
                                    <div className="w-full bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex items-center gap-3">
                                        <FileAudio className="text-emerald-400" size={24} />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-bold text-white truncate">{uploadedFile.name}</p>
                                            <p className="text-[10px] text-slate-500 uppercase">File ready for analysis</p>
                                        </div>
                                        <button onClick={resetInput} className="text-slate-500 hover:text-white transition-colors">
                                            <RefreshCw size={14} />
                                        </button>
                                    </div>
                                )}

                                <AnimatePresence>
                                    {error && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs"
                                        >
                                            <AlertCircle size={14} />
                                            {error}
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {audioUrl && !isRecording && (
                                    <div className="w-full flex flex-col gap-3">
                                        <button
                                            onClick={handleTranscribe}
                                            disabled={isLoading}
                                            className="w-full h-14 bg-white text-slate-900 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-emerald-50 transition-all disabled:opacity-50 flex items-center justify-center gap-3"
                                        >
                                            {isLoading ? <RefreshCw className="animate-spin" size={20} /> : <ChevronRight size={20} />}
                                            {isLoading ? 'Processing Pipeline...' : 'Analyze & Transcribe'}
                                        </button>

                                        <button
                                            onClick={downloadAudio}
                                            className="w-full h-12 bg-slate-800 text-slate-300 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-700 transition-all flex items-center justify-center gap-3 border border-white/5"
                                        >
                                            <Download size={16} />
                                            Download Audio
                                        </button>

                                        {!uploadedFile && (
                                            <button onClick={resetInput} className="text-[10px] text-slate-600 hover:text-slate-400 uppercase font-bold tracking-widest">
                                                Clear Recording
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                    </div>

                    {/* Right Panel: Transcription Terminal */}
                    <div className="col-span-12 lg:col-span-8">
                        <div className="glass-panel h-full rounded-3xl overflow-hidden flex flex-col border border-emerald-500/10 shadow-emerald-500/5 shadow-2xl">
                            <div className="bg-slate-900/80 p-6 flex justify-between items-center border-b border-white/5">
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full bg-red-500/50" />
                                    <div className="w-3 h-3 rounded-full bg-amber-500/50" />
                                    <div className="w-3 h-3 rounded-full bg-emerald-500/50" />
                                    <h3 className="ml-4 text-xs font-mono font-bold tracking-widest text-slate-400 uppercase">Transcription_Output_Terminal</h3>
                                </div>
                                <div className="flex gap-2">
                                    <span className="px-3 py-1 bg-white/5 rounded text-[10px] font-bold text-slate-500">UTF-8</span>
                                    <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded text-[10px] font-bold">WARSH_AN_NAFI</span>
                                </div>
                            </div>

                            <div className="flex-1 p-12 overflow-y-auto flex flex-col justify-center transition-all">
                                {result ? (
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="space-y-8"
                                    >
                                        <p className="font-quran text-right leading-[1.8] text-6xl md:text-7xl text-white animate-glow drop-shadow-sm" dir="rtl">
                                            {result.transcription}
                                        </p>
                                    </motion.div>
                                ) : isLoading ? (
                                    <div className="flex flex-col items-center gap-6">
                                        <div className="w-16 h-16 border-2 border-emerald-500/10 border-t-emerald-500 rounded-full animate-spin" />
                                        <div className="text-center">
                                            <p className="text-emerald-400 font-mono text-sm font-bold uppercase tracking-widest">Running Inference</p>
                                            <p className="text-[10px] text-slate-500 mt-1 uppercase font-bold tracking-tighter">Fine-tuned Whisper model is processing audio features</p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center text-slate-700 opacity-20">
                                        <Volume2 size={80} strokeWidth={0.5} />
                                        <p className="font-quran text-3xl mt-4">بانتظار التلاوة...</p>
                                        <p className="font-mono text-[10px] mt-2 uppercase tracking-[0.5em]">System_Idle / Standby</p>
                                    </div>
                                )}
                            </div>

                            <div className="bg-slate-900/50 p-4 px-8 flex justify-between items-center text-[10px] font-mono font-bold text-slate-600 border-t border-white/5 uppercase">
                                <div className="flex gap-6">
                                    <span className="flex items-center gap-2"><ChevronRight size={10} className="text-emerald-500" /> Model: Whisper-v3-Warsh</span>
                                    <span className="flex items-center gap-2"><ChevronRight size={10} className="text-emerald-500" /> Pipeline: Fine-tuned Adapter</span>
                                </div>
                                <span>© 2026 Quranic ASR Systems</span>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}

function NavIcon({ icon, active = false }: { icon: React.ReactNode; active?: boolean }) {
    return (
        <button className={`p-4 rounded-2xl transition-all ${active
            ? 'bg-emerald-500/10 text-emerald-500 shadow-inner'
            : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
            }`}>
            {icon}
        </button>
    );
}


export default App;
