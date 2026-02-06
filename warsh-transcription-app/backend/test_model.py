import os
import torch
from transformers import WhisperProcessor, WhisperForConditionalGeneration

def test_load():
    model_path = os.path.join(os.getcwd(), "model")
    print(f"Testing model loading from: {model_path}")
    
    if not os.path.exists(model_path):
        print(f"ERROR: Model path {model_path} does not exist.")
        return

    try:
        device = "cuda" if torch.cuda.is_available() else "cpu"
        print(f"Using device: {device}")
        
        processor = WhisperProcessor.from_pretrained(model_path)
        model = WhisperForConditionalGeneration.from_pretrained(model_path).to(device)
        
        print("SUCCESS: Model and processor loaded successfully.")
            
    except Exception as e:
        print(f"FAILED: An error occurred: {e}")

if __name__ == "__main__":
    test_load()
