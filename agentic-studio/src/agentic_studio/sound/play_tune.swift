// Plays notes with the instruments that every Mac has, into a sound file. Started by play_tune.py: swift play_tune.swift <notes.json> <out.wav>
import AVFoundation

struct Note: Codable { let at: Double; let long: Double; let pitch: UInt8; let loud: UInt8 }
struct Part: Codable { let program: UInt8; let drums: Bool; let pan: Float; let notes: [Note] }
struct Tune: Codable { let seconds: Double; let parts: [Part] }

let tune = try JSONDecoder().decode(Tune.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let instruments = URL(fileURLWithPath: "/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls")
let rate = 48000.0
let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!
let engine = AVAudioEngine()
try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: 4096)
var events: [(frame: Int, order: Int, action: () -> Void)] = []  // at the same moment, notes end before others start
for part in tune.parts {
    let player = AVAudioUnitSampler()
    engine.attach(player)
    engine.connect(player, to: engine.mainMixerNode, format: format)
    try player.loadSoundBankInstrument(at: instruments, program: part.program, bankMSB: part.drums ? 0x78 : 0x79, bankLSB: 0)
    player.pan = part.pan
    for note in part.notes {
        events.append((Int(note.at * rate), 1, { player.startNote(note.pitch, withVelocity: note.loud, onChannel: 0) }))
        events.append((Int((note.at + note.long) * rate), 0, { player.stopNote(note.pitch, onChannel: 0) }))
    }
}
events.sort { ($0.frame, $0.order) < ($1.frame, $1.order) }
try engine.start()
let total = Int(tune.seconds * rate)
let file = try AVAudioFile(forWriting: URL(fileURLWithPath: CommandLine.arguments[2]), settings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: rate, AVNumberOfChannelsKey: 2, AVLinearPCMBitDepthKey: 24])
let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 4096)!
var frame = 0, next = 0
while frame < total {
    while next < events.count && events[next].frame <= frame { events[next].action(); next += 1 }
    let until = next < events.count ? min(events[next].frame, total) : total
    guard try engine.renderOffline(AVAudioFrameCount(min(until - frame, 4096)), to: buffer) == .success else { fatalError("the Mac stopped playing") }
    try file.write(from: buffer)
    frame += Int(buffer.frameLength)
}
