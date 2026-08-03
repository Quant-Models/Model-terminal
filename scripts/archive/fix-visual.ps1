# Historical one-off visual cleanup (archived). Only use if you intentionally want
# to strip backdrop-blur/shadow/rounded/slate classes across components.
# Resolves paths relative to the repo root (this file lives in scripts/archive/).
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$components = Join-Path $repoRoot "src\components"
$agIde = Join-Path $repoRoot "src\ag-ide"

if (-not (Test-Path -LiteralPath $components)) {
    Write-Error "components dir not found: $components"
    exit 1
}

$files = Get-ChildItem -Path $components -Filter "*.tsx" -Recurse
if (Test-Path -LiteralPath $agIde) {
    $files += Get-ChildItem -Path $agIde -Filter "*.tsx" -Recurse
} else {
    Write-Output "Skipping src/ag-ide (not present in this checkout)"
}

foreach ($file in $files) {
    $content = Get-Content -Path $file.FullName -Raw

    $original = $content

    # 1. Remove backdrop blur effects
    $content = $content -replace '\s+backdrop-blur-md', ''
    $content = $content -replace '\s+backdrop-blur-sm', ''
    $content = $content -replace '\s+backdrop-blur', ''

    # 2. Replace slate/blue/indigo background classes with transparent (panels use border only)
    $content = $content -replace 'bg-slate-900/40', 'bg-transparent'
    $content = $content -replace 'bg-slate-950/40', 'bg-transparent'
    $content = $content -replace 'bg-slate-800/40', 'bg-transparent'
    $content = $content -replace 'bg-slate-900/30', 'bg-transparent'
    $content = $content -replace 'bg-slate-800/30', 'bg-transparent'
    $content = $content -replace 'bg-slate-900/20', 'bg-transparent'
    $content = $content -replace 'bg-indigo-950/40', 'bg-transparent'
    $content = $content -replace 'bg-indigo-900/40', 'bg-transparent'
    $content = $content -replace 'bg-blue-950/40', 'bg-transparent'

    # 3. Replace custom dark blue hex backgrounds
    $content = $content -replace 'bg-\[#0B0F19\]', 'bg-[#0a0b0d]'
    $content = $content -replace 'bg-\[#0d0e15\]', 'bg-[#0a0b0d]'
    $content = $content -replace 'bg-\[#0D0E15\]', 'bg-[#0a0b0d]'
    $content = $content -replace 'bg-\[#0b0e17\]', 'bg-[#0a0b0d]'

    # 4. Replace slate border colors with white/5
    $content = $content -replace 'border-slate-800/80', 'border-white/5'
    $content = $content -replace 'border-slate-800/50', 'border-white/5'
    $content = $content -replace 'border-slate-800', 'border-white/5'
    $content = $content -replace 'border-slate-900', 'border-white/5'
    $content = $content -replace 'border-indigo-800/80', 'border-white/5'
    $content = $content -replace 'border-indigo-800/50', 'border-white/5'
    $content = $content -replace 'border-indigo-800', 'border-white/5'
    $content = $content -replace 'border-rose-800/80', 'border-white/5'
    $content = $content -replace 'border-rose-800/50', 'border-white/5'
    $content = $content -replace 'border-rose-800', 'border-white/5'

    # 5. Replace slate text colors
    $content = $content -replace 'text-slate-300', 'text-white/40'
    $content = $content -replace 'text-slate-400', 'text-white/40'
    $content = $content -replace 'text-slate-500', 'text-white/40'

    # 6. Replace #00f0ff (cyan-blue) with Tailwind cyan-400 where used as text class
    $content = $content -replace 'text-\[#00f0ff\]', 'text-cyan-400'

    # 7. Replace #DEFF9A (matrix green) with Tailwind emerald-400 where used as text class
    $content = $content -replace 'text-\[#DEFF9A\]', 'text-emerald-400'

    # 8. Replace rounded-lg, rounded-xl, rounded-md, rounded-2xl, rounded-3xl with rounded-none
    $content = $content -replace 'rounded-(xl|lg|md|2xl|3xl)', 'rounded-none'

    # 9. Replace rounded-full with rounded-none
    $content = $content -replace 'rounded-full', 'rounded-none'

    # 10. Replace shadow classes
    $content = $content -replace '\s+shadow-(sm|md|lg|xl|2xl|inner|none)', ''
    $content = $content -replace '\s+shadow-\[[^\]]+\]', ''
    $content = $content -replace '\s+shadow-blue-500/\d+', ''
    $content = $content -replace '\s+shadow-cyan-500/\d+', ''

    # 11. Replace font-sans with font-mono
    $content = $content -replace 'font-sans', 'font-mono'

    if ($content -ne $original) {
        Write-Output "Will edit: $($file.FullName)"
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        Write-Output "Fixed: $($file.Name)"
    }
}

Write-Output "Batch visual cleanup complete!"
