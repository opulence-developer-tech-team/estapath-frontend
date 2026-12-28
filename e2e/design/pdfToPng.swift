// swift pdfToPng.swift <file.pdf> <width in px> <out prefix>
// Each page of a PDF as a picture, drawn by macOS's own reader: how a receipt
// or a statement looks on paper (A4) and across a phone's screen.
import AppKit
import PDFKit

let arguments = CommandLine.arguments
guard arguments.count == 4, let pdf = PDFDocument(url: URL(fileURLWithPath: arguments[1])), let width = Double(arguments[2]) else { exit(1) }
for index in 0..<pdf.pageCount {
  let page = pdf.page(at: index)!
  let box = page.bounds(for: .mediaBox)
  let scale = width / box.width
  let picture = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(width), pixelsHigh: Int((box.height * scale).rounded()), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: picture)
  let context = NSGraphicsContext.current!.cgContext
  context.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  context.fill(CGRect(x: 0, y: 0, width: width, height: box.height * scale))
  context.scaleBy(x: scale, y: scale)
  page.draw(with: .mediaBox, to: context)
  try! picture.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(arguments[3])-\(index + 1).png"))
}
