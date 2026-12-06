$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$taskRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$catalog = Get-Content -Raw -LiteralPath (Join-Path $taskRoot 'content/audio/voice-drafts.json') | ConvertFrom-Json
$destination = Join-Path $taskRoot 'public/assets/audio/voice'
New-Item -ItemType Directory -Path $destination -Force | Out-Null
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $synth.SelectVoice($catalog.voice)
  $synth.Rate = $catalog.rate
  $synth.Volume = 85
  $format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  foreach ($clip in $catalog.clips | Where-Object sample) {
    $file = Join-Path $destination $clip.file
    $synth.SetOutputToWaveFile($file, $format)
    $synth.Speak($clip.text)
    $synth.SetOutputToNull()
    Get-Item -LiteralPath $file | Select-Object Name, Length
  }
} finally { $synth.Dispose() }
