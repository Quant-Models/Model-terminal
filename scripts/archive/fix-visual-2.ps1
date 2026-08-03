# Historical one-off visual cleanup, second pass (archived). Only use if you
# intentionally want to normalize remaining color classes in components.
# Resolves paths relative to the repo root (this file lives in scripts/archive/).
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$components = Join-Path $repoRoot "src\components"

if (-not (Test-Path -LiteralPath $components)) {
    Write-Error "components dir not found: $components"
    exit 1
}

$files = Get-ChildItem -Path $components -Filter "*.tsx" -Recurse

foreach ($file in $files) {
    $content = Get-Content -Path $file.FullName -Raw
    $original = $content

    # Remove remaining backdrop-blur tags
    $content = $content -replace 'backdrop-blur-md', ''
    $content = $content -replace 'backdrop-blur-sm', ''
    $content = $content -replace 'backdrop-blur', ''

    # Remove remaining shadow classes
    $content = $content -replace 'hover:shadow-\[[^\]]*\]', ''
    $content = $content -replace '\s+shadow-\[[^\]]*\]', ''

    # Replace bg-slate-500/10 with bg-transparent
    $content = $content -replace 'bg-slate-500/10', 'bg-transparent'
    $content = $content -replace 'bg-slate-600', 'bg-white/10'

    # Replace #DEFF9A Tailwind class equivalents
    $content = $content -replace 'border-\[#DEFF9A\]/\d+', 'border-emerald-400/30'
    $content = $content -replace 'border-\[#DEFF9A\]', 'border-emerald-400/30'
    $content = $content -replace 'bg-\[#DEFF9A\]/\d+', 'bg-emerald-400/20'
    $content = $content -replace 'bg-\[#DEFF9A\]', 'bg-emerald-400'

    # Replace #00f0ff Tailwind class equivalents
    $content = $content -replace 'border-\[#00f0ff\]/\d+', 'border-cyan-400/30'
    $content = $content -replace 'border-\[#00f0ff\]', 'border-cyan-400/30'
    $content = $content -replace 'bg-\[#00f0ff\]/\d+', 'bg-cyan-400/20'
    $content = $content -replace 'bg-\[#00f0ff\]', 'bg-cyan-400'

    # Inline style hex colors - Recharts chart stroke/fill colors
    $content = $content -replace "'#00f0ff'", "'#06b6d4'"
    $content = $content -replace '"#00f0ff"', '"#06b6d4"'
    $content = $content -replace "'#DEFF9A'", "'#10b981'"
    $content = $content -replace '"#DEFF9A"', '"#10b981"'

    if ($content -ne $original) {
        Write-Output "Will edit: $($file.FullName)"
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        Write-Output "Fixed: $($file.Name)"
    }
}

Write-Output "Second pass visual cleanup complete!"
