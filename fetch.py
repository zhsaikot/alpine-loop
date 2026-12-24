"""Restore the local Qwen3.5 4B Q4_K_M model if the workspace cache is lost."""
import hashlib
import pathlib
import subprocess

url = 'https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_K_M.gguf'
sha = '00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4'
path = pathlib.Path('scratch/local.gguf')
path.parent.mkdir(exist_ok=True)
candidate = path if path.exists() else path.with_suffix('.part')
if candidate != path:
    subprocess.run(['curl','-fL','--retry','3','-C','-','-o',str(candidate),url], check=True)
with candidate.open('rb') as model:
    if hashlib.file_digest(model, 'sha256').hexdigest() != sha:
        raise ValueError('Wrong model checksum')
if candidate != path:
    candidate.replace(path)
