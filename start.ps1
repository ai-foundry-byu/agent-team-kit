# One line takes a student from any Windows 10 or 11 computer to their project, open in Claude Code on the Foundry's account.
# In PowerShell:
#
#   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.ps1))) <owner/repo>
#
# Installs only what is missing, with Windows' own installer (winget). Windows may ask to allow each one. Safe to run again.
param([string]$Repo = "")
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Raw = if ($env:HARNESS_RAW) { $env:HARNESS_RAW } else { "https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main" }
$Bin = Join-Path $env:USERPROFILE ".local\bin"
function Quit($m) { throw "STOP  $m Then paste the same line again. It picks up where it left off." }
function Has($name) { [bool](Get-Command $name -CommandType Application -ErrorAction SilentlyContinue) }
# A new program is on the PATH only in new windows, so read it again.
function Read-Path { $env:Path = (@($env:Path, [Environment]::GetEnvironmentVariable("Path", "Machine"), [Environment]::GetEnvironmentVariable("Path", "User"), $Bin) | Where-Object { $_ }) -join ";" }
function Add-Tool($id, $label, $site) {
  if (-not (Has "winget")) { Quit "$label is missing. Install it from $site." }
  Write-Host "      Installing $label. If Windows asks, choose Yes."
  winget install --id $id --exact --source winget --silent --accept-package-agreements --accept-source-agreements | Out-Host
  Read-Path
}
if ($Repo -and $Repo -notmatch '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') { Quit "`"$Repo`" is not a project name. It looks like owner/repo." }
$env:FOUNDRY_PATH_WAS = $env:Path
New-Item -ItemType Directory -Force -Path $Bin | Out-Null
Read-Path
Write-Host "Checking this computer."

if (-not (Has "git")) { Add-Tool "Git.Git" "Git" "https://git-scm.com/downloads/win"; if (-not (Has "git")) { Quit "Git did not install. Get it from https://git-scm.com/downloads/win." } }
Write-Host "ok    Git"
$have = if (Has "node") { [int]((node -p "process.versions.node.split('.')[0]") | Select-Object -First 1) } else { 0 }
if ($have -lt 22) {
  Add-Tool "OpenJS.NodeJS.LTS" "Node" "https://nodejs.org"
  $env:Path = "$env:ProgramFiles\nodejs;$env:Path"
  if (-not (Has "node") -or [int]((node -p "process.versions.node.split('.')[0]") | Select-Object -First 1) -lt 22) { Quit "Node 22 or newer did not install. Get it from https://nodejs.org." }
}
Write-Host "ok    Node $(node -p process.versions.node)"
if (-not (Has "gh")) { Add-Tool "GitHub.cli" "the GitHub command line tool" "https://cli.github.com"; if (-not (Has "gh")) { Quit "The GitHub command line tool did not install. Get it from https://cli.github.com." } }
Write-Host "ok    GitHub command line tool"
if (-not (Has "claude")) { Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression; Read-Path; if (-not (Has "claude")) { Quit "Claude Code did not install. See https://code.claude.com/docs/en/setup." } }
Write-Host "ok    Claude Code"
$chrome = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) | Where-Object { $_ -and (Test-Path (Join-Path $_ "Google\Chrome\Application\chrome.exe")) }
if (-not $chrome) { Add-Tool "Google.Chrome" "Google Chrome" "https://www.google.com/chrome" }

$file = Join-Path ([IO.Path]::GetTempPath()) ("foundry-" + [guid]::NewGuid().ToString("N") + ".mjs")
if ($Raw -match '^https:') { Invoke-WebRequest "$Raw/student-build/files/scripts/foundry.mjs" -OutFile $file -UseBasicParsing } else { Copy-Item (Join-Path $Raw "student-build/files/scripts/foundry.mjs") $file }
try {
  if ($env:HARNESS_STOP -eq "tools") { node $file setup; if ($LASTEXITCODE) { throw "setup failed" } }
  elseif ($Repo) { node $file start $Repo } else { node $file start }
} finally { Remove-Item $file -ErrorAction SilentlyContinue }
