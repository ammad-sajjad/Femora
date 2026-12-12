import Foundation
import PDFKit
import AppKit
let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
for i in CommandLine.arguments[2].split(separator: ",").map({ Int($0)! }) {
  let page = doc.page(at: i)!
  let img = page.thumbnail(of: NSSize(width: 700, height: 990), for: .mediaBox)
  let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "pg\(i+1).png"))
}
print("pages", doc.pageCount)
