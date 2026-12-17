param(
  [Parameter(Mandatory=$true)][int]$BrowserPid,
  [Parameter(Mandatory=$true)][ValidateSet('Inspect','Open','Original','Translate')][string]$Action
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
# Only inspect the isolated GitHub-hosted Edge window and exact browser controls.
if($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted'){throw 'Disposable runner required'}
$root=[System.Windows.Automation.AutomationElement]::RootElement
$scope=[System.Windows.Automation.TreeScope]::Children
$condition=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty,$BrowserPid)
$windows=@($root.FindAll($scope,$condition))
if(!$windows.Count){throw "No Edge browser window visible to Windows UI Automation (PID $BrowserPid)"}
$walker=[System.Windows.Automation.TreeWalker]::ControlViewWalker
$buttonCond=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Button)
$elements=@()
foreach($window in $windows){
  $buttons=$window.FindAll([System.Windows.Automation.TreeScope]::Descendants,$buttonCond)
  foreach($btn in $buttons){
    try {
      $name=$btn.Current.Name
      if(!$name){continue}
      $isPage=$false;$parent=$walker.GetParent($btn);$depth=0
      while($parent -and $depth -lt 30){
        if($parent.Current.ControlType -eq [System.Windows.Automation.ControlType]::Document){$isPage=$true;break}
        if($parent -eq $window){break}
        $parent=$walker.GetParent($parent);$depth++
      }
      if(!$isPage){$elements+=@([pscustomobject]@{name=$name;enabled=$btn.Current.IsEnabled;offscreen=$btn.Current.IsOffscreen;id=$btn.Current.AutomationId;el=$btn})}
    }catch{}
  }
}
$pattern=switch($Action){
  'Open' {'^(Translate$|Translate (this |the )?page|Translation|Translated page|Show translation|Page translated|This page has been translated)([ .:]|$)'}
  'Original' {'^Show original$'}
  'Translate' {'^Translate$'}
  default {'^$'}
}
$visible=@($elements|Where-Object{$_.enabled -and !$_.offscreen})
$summary=@($visible|Select-Object -First 100 name,id)
if($Action -eq 'Inspect'){ConvertTo-Json -Compress -Depth 4 @{action=$Action;buttons=$summary};exit 0}
$targets=@($visible|Where-Object{$_.name -match $pattern -and ($Action -ne 'Translate' -or $_.id -ne '') -and ($Action -ne 'Open' -or $_.name -ne 'Translate' -or $_.id -eq '')})
if($targets.Count -ne 1){ConvertTo-Json -Compress -Depth 4 @{action=$Action;matches=@($targets|Select-Object name,id);buttons=$summary;ok=$false};exit 2}
$e=$targets[0].el
try {
  $invoke=$e.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $invoke.Invoke()
} catch {
  # Use the accessible button's click point, never a guessed screen coordinate.
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class NativeInput {
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] public static extern void mouse_event(uint flags,uint dx,uint dy,uint data,UIntPtr extra);
}
'@
  $point=$e.GetClickablePoint()
  [NativeInput]::SetCursorPos([int]$point.X,[int]$point.Y)|Out-Null
  [NativeInput]::mouse_event(2,0,0,0,[UIntPtr]::Zero)
  [NativeInput]::mouse_event(4,0,0,0,[UIntPtr]::Zero)
}
ConvertTo-Json -Compress -Depth 4 @{action=$Action;name=$targets[0].name;ok=$true;buttons=$summary}
