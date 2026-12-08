// Slice a tall screenshot into segments: swift tools/slice.swift in.png segHeight outPrefix
import AppKit
let a = CommandLine.arguments
let rep = NSBitmapImageRep(data: try! Data(contentsOf: URL(fileURLWithPath: a[1])))!
let seg = Int(a[2])!, W = rep.pixelsWide, H = rep.pixelsHigh
let cg = rep.cgImage!
var i = 0, y = 0
while y < H {
  let h = min(seg, H - y)
  let part = cg.cropping(to: CGRect(x: 0, y: y, width: W, height: h))!
  let r = NSBitmapImageRep(cgImage: part)
  try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(a[3])-\(String(format: "%02d", i)).png"))
  i += 1; y += seg
}
print(i, "segments")
