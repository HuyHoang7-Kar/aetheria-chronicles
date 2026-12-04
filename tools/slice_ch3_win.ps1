# Dependency-free Windows equivalent of tools/slice_ch3.py (System.Drawing; no Python/Pillow needed).
# Same pipeline: exterior 4-edge BFS white-background removal, enclosed pocket cleanup (bosses),
# anti-halo feathering, tight crop (pad 2), premultiplied area-average resize.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;

public static class Ch3Slicer {
  // Returns straight-alpha BGRA bytes (w*h*4)
  public static byte[] Load(Bitmap bmp, out int w, out int h) {
    w = bmp.Width; h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var d = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    byte[] buf = new byte[w * h * 4];
    System.Runtime.InteropServices.Marshal.Copy(d.Scan0, buf, 0, buf.Length);
    bmp.UnlockBits(d);
    return buf;
  }

  public static byte[] RemoveBg(byte[] a, int w, int h, bool cleanPockets) {
    var cleared = new bool[w * h];
    var outer = new bool[w * h];
    for (int i = 0; i < w * h; i++) {
      byte b = a[i*4], g = a[i*4+1], r = a[i*4+2];
      outer[i] = r >= 240 && g >= 240 && b >= 240;
    }
    var q = new Queue<int>();
    Action<int> seed = idx => { if (outer[idx] && !cleared[idx]) { cleared[idx] = true; q.Enqueue(idx); } };
    for (int x = 0; x < w; x++) { seed(x); seed((h-1)*w + x); }
    for (int y = 0; y < h; y++) { seed(y*w); seed(y*w + w-1); }
    while (q.Count > 0) {
      int c = q.Dequeue(); int cx = c % w, cy = c / w;
      if (cx > 0   && !cleared[c-1] && outer[c-1]) { cleared[c-1] = true; q.Enqueue(c-1); }
      if (cx+1 < w && !cleared[c+1] && outer[c+1]) { cleared[c+1] = true; q.Enqueue(c+1); }
      if (cy > 0   && !cleared[c-w] && outer[c-w]) { cleared[c-w] = true; q.Enqueue(c-w); }
      if (cy+1 < h && !cleared[c+w] && outer[c+w]) { cleared[c+w] = true; q.Enqueue(c+w); }
    }
    if (cleanPockets) {
      for (int i = 0; i < w * h; i++) {
        if (cleared[i]) continue;
        int b = a[i*4], g = a[i*4+1], r = a[i*4+2];
        int sat = Math.Max(Math.Max(r,g),b) - Math.Min(Math.Min(r,g),b);
        if (r >= 248 && g >= 248 && b >= 248 && sat <= 6) cleared[i] = true;
      }
    }
    var res = (byte[])a.Clone();
    for (int i = 0; i < w * h; i++) if (cleared[i]) { res[i*4]=0; res[i*4+1]=0; res[i*4+2]=0; res[i*4+3]=0; }
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
      int i = y*w + x;
      if (cleared[i]) continue;
      bool adj = (x>0 && cleared[i-1]) || (x+1<w && cleared[i+1]) || (y>0 && cleared[i-w]) || (y+1<h && cleared[i+w]);
      if (!adj) continue;
      int b = a[i*4], g = a[i*4+1], r = a[i*4+2];
      int luma = (r+g+b)/3;
      int sat = Math.Max(Math.Max(r,g),b) - Math.Min(Math.Min(r,g),b);
      if (luma > 208 && sat < 30) {
        if (luma >= 234) res[i*4+3] = 0;
        else {
          double keep = Math.Min(0.82, Math.Max(0.15, (234.0 - luma) / 26.0));
          res[i*4+3] = (byte)Math.Round(res[i*4+3] * keep);
        }
      }
    }
    return res;
  }

  public static void CropTight(byte[] a, int w, int h, int pad, out byte[] o, out int ow, out int oh) {
    int minX = w, minY = h, maxX = -1, maxY = -1;
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++)
      if (a[(y*w+x)*4+3] >= 12) { if (x<minX) minX=x; if (x>maxX) maxX=x; if (y<minY) minY=y; if (y>maxY) maxY=y; }
    if (maxX < 0) { o = a; ow = w; oh = h; return; }
    minX = Math.Max(0, minX-pad); minY = Math.Max(0, minY-pad);
    maxX = Math.Min(w-1, maxX+pad); maxY = Math.Min(h-1, maxY+pad);
    ow = maxX-minX+1; oh = maxY-minY+1;
    o = new byte[ow*oh*4];
    for (int y = 0; y < oh; y++) Buffer.BlockCopy(a, ((minY+y)*w+minX)*4, o, y*ow*4, ow*4);
  }

  // Premultiplied area-average resize, saves straight-alpha PNG
  public static string SaveResized(byte[] a, int w, int h, string outPath, int targetH, int maxDim) {
    double scale = targetH > 0 ? (double)targetH / Math.Max(1, h) : Math.Min(1.0, (double)maxDim / Math.Max(1, Math.Max(w, h)));
    int ow = Math.Max(1, (int)Math.Round(w * scale)), oh = Math.Max(1, (int)Math.Round(h * scale));
    double sx = (double)w / ow, sy = (double)h / oh;
    var bmp = new Bitmap(ow, oh, PixelFormat.Format32bppArgb);
    var d = bmp.LockBits(new Rectangle(0,0,ow,oh), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
    byte[] o = new byte[ow*oh*4];
    for (int y = 0; y < oh; y++) for (int x = 0; x < ow; x++) {
      double x0 = x*sx, x1 = (x+1)*sx, y0 = y*sy, y1 = (y+1)*sy;
      double sb=0, sg=0, sr=0, sa=0, sw=0;
      for (int yy = (int)Math.Floor(y0); yy < Math.Min(h, (int)Math.Ceiling(y1)); yy++) {
        double wy = Math.Min(y1, yy+1) - Math.Max(y0, yy);
        for (int xx = (int)Math.Floor(x0); xx < Math.Min(w, (int)Math.Ceiling(x1)); xx++) {
          double wx = Math.Min(x1, xx+1) - Math.Max(x0, xx);
          double wt = wx*wy; int i = (yy*w+xx)*4; double al = a[i+3]/255.0;
          sb += a[i]*al*wt; sg += a[i+1]*al*wt; sr += a[i+2]*al*wt; sa += al*wt; sw += wt;
        }
      }
      int oi = (y*ow+x)*4;
      if (sa > 1e-6 && sw > 0) {
        o[oi] = (byte)Math.Min(255, Math.Round(sb/sa)); o[oi+1] = (byte)Math.Min(255, Math.Round(sg/sa)); o[oi+2] = (byte)Math.Min(255, Math.Round(sr/sa));
        o[oi+3] = (byte)Math.Min(255, Math.Round(255.0*sa/sw));
      }
    }
    System.Runtime.InteropServices.Marshal.Copy(o, 0, d.Scan0, o.Length);
    bmp.UnlockBits(d);
    Directory.CreateDirectory(Path.GetDirectoryName(outPath));
    bmp.Save(outPath, ImageFormat.Png);
    bmp.Dispose();
    return ow + "x" + oh + " " + Math.Round(new FileInfo(outPath).Length / 1024.0, 1) + "KB";
  }
}
"@ -ReferencedAssemblies System.Drawing

function Find-Src($stem) {
  foreach ($e in '.png', '.jpg', '.jpeg') { $p = Join-Path $repo "raw_assets\$stem$e"; if (Test-Path $p) { return $p } }
  return $null
}
function Process-Image($bmp, $outRel, $targetH, $maxDim, $cleanPockets) {
  $w = 0; $h = 0
  $buf = [Ch3Slicer]::Load($bmp, [ref]$w, [ref]$h)
  $clean = [Ch3Slicer]::RemoveBg($buf, $w, $h, $cleanPockets)
  $o = $null; $ow = 0; $oh = 0
  [Ch3Slicer]::CropTight($clean, $w, $h, 2, [ref]$o, [ref]$ow, [ref]$oh)
  return [Ch3Slicer]::SaveResized($o, $ow, $oh, (Join-Path $repo $outRel), $targetH, $maxDim)
}

$n = 0
foreach ($b in @(
  @('sand_sorcerer',  'assets\bosses\sand_sorcerer.png',  460),
  @('desert_stalker', 'assets\bosses\desert_stalker.png', 360))) {
  $src = Find-Src $b[0]
  if (-not $src) { Write-Output "  [skip] raw_assets/$($b[0]) not found"; continue }
  $bmp = [System.Drawing.Bitmap]::FromFile($src)
  $info = Process-Image $bmp $b[1] $b[2] 0 $true
  $bmp.Dispose(); $n++
  Write-Output ("  [{0:00}/08] {1,-46} {2}" -f $n, $b[1], $info)
}

$gridSrc = Find-Src 'grid_ch3_assets'
if ($gridSrc) {
  $grid = [System.Drawing.Bitmap]::FromFile($gridSrc)
  $specs = @(
    @('assets\vfx\bosses\boss_proj_sand_spear.png', 192), @('assets\props\bone_dragon_nest.png', 256),
    @('assets\vfx\bosses\boss_bone_spike.png', 160),     @('assets\items\oasis_elixir.png', 128),
    @('assets\items\mirage_cloak_charm.png', 128),       @('assets\props\stalker_totem.png', 220))
  for ($i = 0; $i -lt 6; $i++) {
    $row = [Math]::Floor($i / 3); $col = $i % 3
    $x0 = [int][Math]::Round($grid.Width * $col / 3); $x1 = [int][Math]::Round($grid.Width * ($col + 1) / 3)
    $y0 = [int][Math]::Round($grid.Height * $row / 2); $y1 = [int][Math]::Round($grid.Height * ($row + 1) / 2)
    $rect = New-Object System.Drawing.Rectangle($x0, $y0, ($x1 - $x0), ($y1 - $y0))
    $cell = $grid.Clone($rect, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $info = Process-Image $cell $specs[$i][0] 0 $specs[$i][1] $false
    $cell.Dispose(); $n++
    Write-Output ("  [{0:00}/08] {1,-46} {2}" -f $n, $specs[$i][0], $info)
  }
  $grid.Dispose()
}
Write-Output "EXPORTED $n/8 CH.III SPRITES."
