import os
import time
import torch
import librosa
import numpy as np
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from transformers import WhisperProcessor, WhisperForConditionalGeneration

app = FastAPI(title="Warsh Recitation Transcription API")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration
MODEL_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "model")
device = "cuda" if torch.cuda.is_available() else "cpu"

print(f"Loading model from {MODEL_PATH} on {device}...")
try:
    processor = WhisperProcessor.from_pretrained(MODEL_PATH)
    model = WhisperForConditionalGeneration.from_pretrained(MODEL_PATH).to(device)
    
    # Model Refinement as per notebook
    model.config.forced_decoder_ids = None
    model.config.suppress_tokens = []
    model.eval()
    
    print("Model loaded successfully.")
except Exception as e:
    print(f"Error loading model: {e}")
    model = None
    processor = None

@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    if not model or not processor:
        raise HTTPException(status_code=500, detail="Model not loaded")

    start_time = time.time()
    
    try:
        # Read file
        content = await file.read()
        
        # Save temp file with extension to help decoders
        ext = file.filename.split('.')[-1] if '.' in file.filename else 'webm'
        temp_filename = f"temp_audio.{ext}"
        
        with open(temp_filename, "wb") as f:
            f.write(content)
            
        # Load and resample audio
        print(f"Received audio file: {file.filename}, size: {len(content)} bytes")
        try:
            # Try to load with librosa (which uses audioread/soundfile)
            audio, sr = librosa.load(temp_filename, sr=16000)
            print(f"Audio loaded successfully. Duration: {len(audio)/16000:.2f}s")
        except Exception as audio_err:
            print(f"Audio decoding error: {audio_err}")
            detail = f"Audio decoding failed. For non-WAV files, ensure FFmpeg is installed. Error: {str(audio_err)}"
            raise HTTPException(status_code=400, detail=detail)
            
        duration = len(audio) / 16000
        
        # Preprocess
        input_features = processor(audio, sampling_rate=16000, return_tensors="pt").input_features.to(device)
        
        # Inference with advanced parameters from notebook
        with torch.no_grad():
            generated_ids = model.generate(
                input_features,
                max_length=1024,
                num_beams=8,
                no_repeat_ngram_size=3,
                early_stopping=True
            )
        
        transcription = processor.batch_decode(generated_ids, skip_special_tokens=True)[0]
        
        end_time = time.time()
        rtf = (end_time - start_time) / duration if duration > 0 else 0
        
        return {
            "transcription": transcription,
            "metrics": {
                "rtf": round(rtf, 4),
                "duration": round(duration, 2),
                "inference_time": round(end_time - start_time, 2)
            }
        }
    except Exception as e:
        print(f"Final error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        # Cleanup all possible temp files
        for f in os.listdir("."):
            if f.startswith("temp_audio"):
                try:
                    os.remove(f)
                except:
                    pass

@app.get("/health")
async def health():
    return {"status": "ok", "model_loaded": model is not None}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
