param(
    [Parameter(Mandatory = $true)][ValidateSet('start', 'stop')][string]$Action,
    [Parameter(Mandatory = $true)][string]$Service,
    [string]$Log = (Join-Path $env:TEMP 'quick-launch.log'),
    [switch]$Elevated
)

$ErrorActionPreference = 'Continue'

function Write-Log([string]$Message) {
    $dir = Split-Path -Parent $Log
    if ($dir -and -not (Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    Add-Content -LiteralPath $Log -Value ("{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message) -Encoding utf8
}

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal $identity
$isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Log ("request-elevation {0} '{1}' user={2}" -f $Action, $Service, $identity.Name)
    try {
        # One quoted argument string: an ArgumentList array is joined without quoting,
        # which truncated names like "1C:Enterprise 8.3 Server Agent (x86-64)".
        $argumentString = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Action {1} -Service "{2}" -Log "{3}" -Elevated' -f $PSCommandPath, $Action, $Service, $Log
        Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argumentString | Out-Null
        Write-Log ("elevation-started {0} '{1}'" -f $Action, $Service)
    }
    catch {
        Write-Log ("elevation-failed {0} '{1}' : {2}" -f $Action, $Service, $_.Exception.Message)
        exit 2
    }
    exit 0
}

$output = & sc.exe $Action $Service 2>&1
$code = $LASTEXITCODE
$text = (($output | Out-String).Trim() -replace '\s+', ' ')
Write-Log ("elevated-action {0} '{1}' exit={2} out={3}" -f $Action, $Service, $code, $text)
exit $code
