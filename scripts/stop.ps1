# Stops Animulog's dev servers (ports 3001 and 5173), but only processes that belong to this repo.
# The server's listening process runs as "node src/server.ts", with no repo path in its command line,
# so a process counts as Animulog's when it or any of its parents (nodemon, vite, concurrently) runs
# from this folder.

$ports = 3001, 5173
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path.TrimEnd("\") + "\"

$processesById = @{}
Get-CimInstance Win32_Process | ForEach-Object { $processesById[[int]$_.ProcessId] = $_ }

$isAnimulogProcess = {
    param([int]$processId)
    $visitedIds = @{}
    while ($processesById.ContainsKey($processId) -and -not $visitedIds.ContainsKey($processId)) {
        $visitedIds[$processId] = $true
        $process = $processesById[$processId]
        $commandLine = "$($process.CommandLine)".Replace("/", "\")
        if ($commandLine.IndexOf($repoRoot, [StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
        $processId = [int]$process.ParentProcessId
    }
    return $false
}

$listeningIds = Get-NetTCPConnection -LocalPort $ports -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique

if (-not $listeningIds) {
    Write-Host "Nothing is listening on ports $($ports -join ', ')."
    exit 0
}

foreach ($listeningId in $listeningIds) {
    $process = $processesById[[int]$listeningId]
    $name = if ($process) { $process.Name } else { "unknown" }
    if (& $isAnimulogProcess $listeningId) {
        Stop-Process -Id $listeningId -Force
        Write-Host "Stopped $name (PID $listeningId)."
    } else {
        Write-Host "Left $name (PID $listeningId) running: it isn't part of Animulog."
    }
}
