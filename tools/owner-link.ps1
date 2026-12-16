param([switch]$Remove)

$ErrorActionPreference = 'Stop'
$scheme = 'teng78-blog'
$user = [Microsoft.Win32.Registry]::CurrentUser
$key = "Software\Classes\$scheme"
$manager = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\manage.mjs'))
$handler = 'shell\open\command'

$entry = $user.OpenSubKey($key)
if ($entry) {
    $command = $entry.OpenSubKey($handler)
    if ($entry.GetValue('Teng78BlogOwner') -ne $manager -or !$command -or
        $command.GetValue('') -ne $entry.GetValue('Teng78BlogCommand')) {
        throw "Another registration owns $scheme. No changes made."
    }
    $command.Close()
    $entry.Close()
    if ($Remove) {
        $user.DeleteSubKeyTree($key)
        Write-Output "Removed $scheme for this user."
        return
    }
} elseif ($Remove) {
    return
} elseif ([Microsoft.Win32.Registry]::ClassesRoot.OpenSubKey($scheme)) {
    throw "Another registration owns $scheme. No changes made."
}

$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
if (!(Test-Path -LiteralPath $manager -PathType Leaf)) { throw 'Missing manage.mjs.' }
$launch = '"{0}" "{1}" --from-blog "%1"' -f $node, $manager
$entry = $user.CreateSubKey($key)
$entry.SetValue('', "URL:$scheme")
$entry.SetValue('URL Protocol', '')
$entry.SetValue('Teng78BlogOwner', $manager)
$command = $entry.CreateSubKey($handler)
$command.SetValue('', $launch)
$entry.SetValue('Teng78BlogCommand', $launch)
$command.Close()
$entry.Close()
Write-Output "Installed $scheme for this user."
