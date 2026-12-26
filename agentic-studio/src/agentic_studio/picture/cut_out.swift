// Finds what is in front in a picture, usually a person, and writes how much of every point belongs to it (white: all of it).
// Started by thumbnail_parts.py: swift cut_out.swift <picture> <mask.png>. Needs macOS 14.
import CoreImage
import Foundation
import Vision

let handler = VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1]))
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let found = request.results?.first else {
    FileHandle.standardError.write(Data("nothing in this picture stands out as being in front\n".utf8))
    exit(1)
}
let mask = CIImage(cvPixelBuffer: try found.generateScaledMaskForImage(forInstances: found.allInstances, from: handler))
try CIContext().writePNGRepresentation(of: mask, to: URL(fileURLWithPath: CommandLine.arguments[2]), format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)
