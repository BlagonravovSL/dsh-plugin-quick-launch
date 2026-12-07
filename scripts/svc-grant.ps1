param(
    [string]$Services = '',
    [string]$Log = (Join-Path $env:TEMP 'quick-launch.log'),
    [switch]$Elevated,
    [switch]$DryRun
)

$ErrorActionPreference = 'Continue'

function Write-Log([string]$Message) {
    $dir = Split-Path -Parent $Log
    if ($dir -and -not (Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    Add-Content -LiteralPath $Log -Value ("{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message) -Encoding utf8
}

$list = @($Services -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_.Length -gt 0 })
if ($list.Count -eq 0) {
    Write-Log 'grant-failed : no services given'
    exit 2
}

if ($DryRun) {
    Write-Log ("grant-dryrun services={0}" -f ($list -join ' | '))
    exit 0
}

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal $identity
$isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Log ("grant-request-elevation services={0}" -f ($list -join ' | '))
    try {
        # One quoted argument string: an ArgumentList array is joined without quoting,
        # which truncated the 1C service name to "1C:Enterprise".
        $argumentString = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Log "{1}" -Elevated -Services "{2}"' -f $PSCommandPath, $Log, ($list -join ';')
        Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argumentString | Out-Null
        Write-Log 'grant-elevation-started'
    }
    catch {
        Write-Log ("grant-elevation-failed : {0}" -f $_.Exception.Message)
        exit 2
    }
    exit 0
}

$sid = $identity.User.Value
Write-Log ("grant-start user={0} sid={1}" -f $identity.Name, $sid)

foreach ($service in $list) {
    $sddl = ((& sc.exe sdshow $service) -join '').Trim()
    if ([string]::IsNullOrWhiteSpace($sddl)) {
        Write-Log ("grant-failed '{0}' : cannot read SDDL" -f $service)
        continue
    }
    if ($sddl -like "*$sid*") {
        Write-Log ("grant-skip '{0}' : already granted" -f $service)
        continue
    }
    $ace = "(A;;CCLCSWRPWPDTLOCRRC;;;$sid)"
    $marker = $sddl.IndexOf('S:')
    $new = if ($marker -gt 0) { $sddl.Substring(0, $marker) + $ace + $sddl.Substring($marker) } else { $sddl + $ace }
    $result = & sc.exe sdset $service $new 2>&1
    $code = $LASTEXITCODE
    Write-Log ("grant-set '{0}' exit={1} out={2}" -f $service, $code, ((($result | Out-String).Trim()) -replace '\s+', ' '))
}

exit 0
