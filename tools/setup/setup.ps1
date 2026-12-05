<#
.SYNOPSIS
  Cartivo — primer arranque en Windows (PowerShell 5.1 o 7).

.DESCRIPTION
  Instala lo que falte para trabajar con Cartivo, sin permisos de
  administrador: fnm (gestor de versiones de Node) con winget, el Node de
  .node-version, el pnpm de "packageManager" y las dependencias. Se puede
  repetir: lo que ya está no se toca.

.EXAMPLE
  .\tools\setup\setup.ps1
.EXAMPLE
  .\tools\setup\setup.ps1 -E2E -Check
#>
[CmdletBinding()]
param(
  # Además, Chromium para las pruebas E2E.
  [switch]$E2E,
  # Además, check, lint y pruebas unitarias.
  [switch]$Check,
  # No añadir fnm al perfil de PowerShell.
  [switch]$SkipProfile
)
$ErrorActionPreference = 'Stop'

function Step($text) { Write-Host "`n> $text" -ForegroundColor Cyan }
function Ok($text) { Write-Host "  OK $text" -ForegroundColor Green }
function Fail($text) { Write-Host "  ERROR $text" -ForegroundColor Red; exit 1 }
function Have($name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }
function Run($file, [string[]]$arguments) {
  & $file @arguments
  if ($LASTEXITCODE -ne 0) { Fail "$file $($arguments -join ' ') terminó con código $LASTEXITCODE" }
}
# winget instala en el PATH del usuario: esta sesión lo recarga sin reiniciar.
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
    [Environment]::GetEnvironmentVariable('Path', 'User')
}

$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $root

$nodeVersion = (Get-Content '.node-version' -Raw).Trim().TrimStart('v')
$packageManager = (Get-Content 'package.json' -Raw | ConvertFrom-Json).packageManager
if (-not $nodeVersion) { Fail 'No se pudo leer .node-version' }
if ($packageManager -notmatch '^pnpm@(.+)$') { Fail 'No se pudo leer packageManager en package.json' }
$pnpmVersion = $Matches[1]
Write-Host "Cartivo pide Node $nodeVersion y pnpm $pnpmVersion."

Step 'Git'
if (-not (Have 'git')) {
  if (-not (Have 'winget')) { Fail 'Instala Git (https://git-scm.com) y vuelve a ejecutar.' }
  Run 'winget' @('install', '--id', 'Git.Git', '-e', '--accept-source-agreements', '--accept-package-agreements')
  Refresh-Path
}
Ok (git --version)

Step "Node $nodeVersion"
$current = if (Have 'node') { (node -v) } else { '' }
if ($current -eq "v$nodeVersion") {
  Ok "Node $current ya instalado"
} else {
  if (-not (Have 'fnm')) {
    if (-not (Have 'winget')) { Fail "Instala Node $nodeVersion o fnm (https://github.com/Schniz/fnm) y vuelve a ejecutar." }
    Run 'winget' @('install', '--id', 'Schniz.fnm', '-e', '--accept-source-agreements', '--accept-package-agreements')
    Refresh-Path
  }
  if (-not (Have 'fnm')) { Fail 'fnm no está en el PATH: abre una terminal nueva y vuelve a ejecutar.' }
  fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
  Run 'fnm' @('install', $nodeVersion)
  Run 'fnm' @('use', $nodeVersion)
  if ((node -v) -ne "v$nodeVersion") { Fail "Node activo: $(node -v), se esperaba v$nodeVersion" }
  Ok "Node $(node -v) (fnm)"
  # fnm en cada terminal nueva: una línea en el perfil, una sola vez.
  $line = 'fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression'
  if (-not $SkipProfile) {
    if (-not (Test-Path $PROFILE)) { New-Item -ItemType File -Path $PROFILE -Force | Out-Null }
    if (-not (Select-String -Path $PROFILE -SimpleMatch $line -Quiet)) {
      Add-Content -Path $PROFILE -Value $line
      Ok "fnm añadido a tu perfil ($PROFILE)"
    }
  }
}

Step "pnpm $pnpmVersion"
$pnpm = if (Have 'pnpm') { (pnpm -v) } else { '' }
if ($pnpm -eq $pnpmVersion) {
  Ok "pnpm $pnpm ya activo"
} else {
  $viaCorepack = $false
  if (Have 'corepack') {
    # Windows PowerShell 5.1 turns a native program's stderr into errors, and
    # with 'Stop' a corepack warning would end the script: npm is the fallback.
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
      corepack enable 2>$null
      if ($LASTEXITCODE -eq 0) {
        corepack prepare "pnpm@$pnpmVersion" --activate
        $viaCorepack = ($LASTEXITCODE -eq 0)
      }
    } catch {
      $viaCorepack = $false
    } finally {
      $ErrorActionPreference = $previous
    }
  }
  if (-not $viaCorepack) { Run 'npm' @('install', '-g', "pnpm@$pnpmVersion") }
  if ((pnpm -v) -ne $pnpmVersion) { Fail "pnpm activo: $(pnpm -v), se esperaba $pnpmVersion" }
  Ok "pnpm $(pnpm -v)"
}

Step 'Dependencias'
Run 'pnpm' @('install', '--frozen-lockfile')
Run 'pnpm' @('verify:core')
Ok 'Dependencias instaladas y núcleos WASM verificados'

if ($E2E) {
  Step 'Chromium para las pruebas E2E'
  Run 'pnpm' @('exec', 'playwright', 'install', 'chromium')
  Ok 'Chromium listo (pnpm test:e2e)'
}

if ($Check) {
  Step 'Comprobaciones'
  Run 'pnpm' @('check')
  Run 'pnpm' @('lint')
  Run 'pnpm' @('test')
  Ok 'check, lint y pruebas unitarias en verde'
}

Write-Host "`nListo.  pnpm dev -> http://127.0.0.1:5173   |   pnpm build; pnpm preview -> http://127.0.0.1:4173" -ForegroundColor Green
