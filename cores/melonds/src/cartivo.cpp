// Cartivo bridge to melonDS (GPL-3.0-or-later,
// https://github.com/melonDS-emu/melonDS), Nintendo DS mode only.
// Original Cartivo code; linked with melonDS, the resulting binary is
// GPL-3.0-or-later. Emulation only: ROM, battery save and snapshots enter
// and leave as bytes. No files, network, JIT, OpenGL or threads, and no
// Nintendo BIOS or firmware: FreeBIOS (BSD-2-Clause) and the firmware
// settings melonDS generates, with the cartridge started directly.
#include <cstdarg>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <functional>
#include <memory>
#include <string>
#include <vector>

#include "Args.h"
#include "NDS.h"
#include "NDSCart.h"
#include "Platform.h"
#include "Savestate.h"

using namespace melonDS;

namespace {

constexpr unsigned WIDTH = 256;
constexpr unsigned SCREEN = 192;
constexpr unsigned SAMPLE_RATE = 48000;
/* 33.513982 MHz over 355 dots of 6 cycles by 263 lines. */
constexpr double FRAME_RATE = 33513982.0 / (355.0 * 6.0 * 263.0);

struct Game {
    std::unique_ptr<NDS> nds;
    /* Top screen over bottom screen, RGBA. */
    uint32_t pixels[WIDTH * SCREEN * 2];
    float audio[SAMPLE_RATE];
    std::unique_ptr<Savestate> state;
};

/* RetroPad order (libretroInputBits) to the DS's KEYINPUT and EXTKEYIN:
 * B, Y, Select, Start, Up, Down, Left, Right, A, X, L, R. */
constexpr uint8_t KEYS[12] = {1, 11, 2, 3, 6, 7, 5, 4, 0, 10, 9, 8};

void take_picture(Game *g)
{
    const auto &gpu = g->nds->GPU;
    for (unsigned screen = 0; screen < 2; screen++) {
        const uint32_t *from = gpu.Framebuffer[gpu.FrontBuffer][screen].get();
        uint32_t *to = g->pixels + screen * WIDTH * SCREEN;
        if (!from) continue;
        for (unsigned i = 0; i < WIDTH * SCREEN; i++) {
            const uint32_t p = from[i]; /* 0xAARRGGBB */
            to[i] = 0xFF000000u | ((p & 0xFF) << 16) | (p & 0xFF00) | ((p >> 16) & 0xFF);
        }
    }
}

bool load_state(Game *g, void *data, uint32_t length)
{
    Savestate state(data, length, false);
    return !state.Error && g->nds->DoSavestate(&state) && !state.Error;
}

} // namespace

extern "C" {

void cartivo_free(Game *g) { delete g; }

Game *cartivo_create(const uint8_t *rom, size_t length)
{
    auto cart = NDSCart::ParseROM(rom, static_cast<u32>(length));
    if (!cart) return nullptr;
    Game *g = new Game();
    NDSArgs args;
    args.OutputSampleRate = SAMPLE_RATE;
    g->nds = std::make_unique<NDS>(std::move(args), g);
    NDS::Current = g->nds.get();
    g->nds->Reset();
    g->nds->SetNDSCart(std::move(cart));
    const time_t now = time(nullptr);
    const tm *date = gmtime(&now);
    if (date)
        g->nds->RTC.SetDateTime(date->tm_year + 1900, date->tm_mon + 1, date->tm_mday,
                                date->tm_hour, date->tm_min, date->tm_sec);
    g->nds->SetupDirectBoot("game.nds");
    g->nds->Start();
    take_picture(g);
    return g;
}

unsigned cartivo_save_size(Game *g) { return g->nds->GetNDSSaveLength(); }

void cartivo_load_save(Game *g, const uint8_t *data, size_t length)
{
    g->nds->SetNDSSave(data, static_cast<u32>(length));
}

void cartivo_save(Game *g, uint8_t *out)
{
    if (const u8 *save = g->nds->GetNDSSave()) memcpy(out, save, g->nds->GetNDSSaveLength());
}

void cartivo_set_input(Game *g, unsigned bits)
{
    uint32_t keys = 0xFFF; /* 0: pressed */
    for (unsigned i = 0; i < 12; i++)
        if (bits & (1u << i)) keys &= ~(1u << KEYS[i]);
    g->nds->SetKeyMask(keys);
}

/* The stylus on the bottom screen (0–255, 0–191), or lifted. */
void cartivo_set_touch(Game *g, int down, unsigned x, unsigned y)
{
    if (down && x < WIDTH && y < SCREEN) g->nds->TouchScreen(x, y);
    else g->nds->ReleaseScreen();
}

double cartivo_frame_rate(Game *) { return FRAME_RATE; }

unsigned cartivo_frames(Game *g, unsigned count)
{
    static s16 block[SAMPLE_RATE / 10 * 2];
    unsigned samples = 0;
    NDS::Current = g->nds.get();
    while (count--) {
        g->nds->RunFrame();
        const int got = g->nds->SPU.ReadOutput(block, SAMPLE_RATE / 10);
        for (int i = 0; i < got && samples < SAMPLE_RATE; i++)
            g->audio[samples++] = (block[i * 2] + block[i * 2 + 1]) / 65536.0f;
    }
    take_picture(g);
    return samples;
}

const uint32_t *cartivo_pixels(Game *g) { return g->pixels; }
const float *cartivo_audio(Game *g) { return g->audio; }

/* Takes the snapshot too: its size is only known once written. */
unsigned cartivo_state_size(Game *g)
{
    g->state = std::make_unique<Savestate>(24 * 1024 * 1024);
    if (g->state->Error || !g->nds->DoSavestate(g->state.get())) {
        g->state.reset();
        return 0;
    }
    g->state->Finish();
    return g->state->Length();
}

void cartivo_save_state(Game *g, uint8_t *out)
{
    if (!g->state) return;
    memcpy(out, g->state->Buffer(), g->state->Length());
    g->state.reset();
}

/* 0 on success. melonDS reads in place, so a state it refuses half-way is
 * undone with one taken just before. */
int cartivo_load_state(Game *g, uint8_t *data, size_t length)
{
    Savestate before(24 * 1024 * 1024);
    if (before.Error || !g->nds->DoSavestate(&before)) return 2;
    before.Finish();
    if (load_state(g, data, static_cast<uint32_t>(length))) return 0;
    load_state(g, before.Buffer(), before.Length());
    return 1;
}

} // extern "C"

/* What melonDS asks of its host: no files, threads, network, camera,
 * microphone or add-ons here. */
namespace melonDS::Platform {

void SignalStop(StopReason, void *) {}

std::string GetLocalFilePath(const std::string &name) { return name; }
FileHandle *OpenFile(const std::string &, FileMode) { return nullptr; }
FileHandle *OpenLocalFile(const std::string &, FileMode) { return nullptr; }
bool FileExists(const std::string &) { return false; }
bool LocalFileExists(const std::string &) { return false; }
bool CheckFileWritable(const std::string &) { return false; }
bool CheckLocalFileWritable(const std::string &) { return false; }
bool CloseFile(FileHandle *) { return true; }
bool IsEndOfFile(FileHandle *) { return true; }
bool FileReadLine(char *, int, FileHandle *) { return false; }
u64 FilePosition(FileHandle *) { return 0; }
bool FileSeek(FileHandle *, s64, FileSeekOrigin) { return false; }
void FileRewind(FileHandle *) {}
u64 FileRead(void *, u64, u64, FileHandle *) { return 0; }
bool FileFlush(FileHandle *) { return false; }
u64 FileWrite(const void *, u64, u64, FileHandle *) { return 0; }
u64 FileWriteFormatted(FileHandle *, const char *, ...) { return 0; }
u64 FileLength(FileHandle *) { return 0; }

void Log(LogLevel, const char *, ...) {}

/* One thread: the software renderer draws in step with the console. */
struct Semaphore { int count = 0; };
Thread *Thread_Create(std::function<void()>) { return nullptr; }
void Thread_Free(Thread *) {}
void Thread_Wait(Thread *) {}
Semaphore *Semaphore_Create() { return new Semaphore(); }
void Semaphore_Free(Semaphore *s) { delete s; }
void Semaphore_Reset(Semaphore *s) { s->count = 0; }
void Semaphore_Wait(Semaphore *s) { if (s->count) s->count--; }
bool Semaphore_TryWait(Semaphore *s, int) { return s->count ? (s->count--, true) : false; }
void Semaphore_Post(Semaphore *s, int n) { s->count += n; }
Mutex *Mutex_Create() { return nullptr; }
void Mutex_Free(Mutex *) {}
void Mutex_Lock(Mutex *) {}
void Mutex_Unlock(Mutex *) {}
bool Mutex_TryLock(Mutex *) { return true; }
void Sleep(u64) {}
u64 GetMSCount() { return GetUSCount() / 1000; }
u64 GetUSCount()
{
    timespec now {};
    clock_gettime(CLOCK_MONOTONIC, &now);
    return now.tv_sec * 1000000ull + now.tv_nsec / 1000;
}

/* The save is read from the cartridge (cartivo_save). */
void WriteNDSSave(const u8 *, u32, u32, u32, void *) {}
void WriteGBASave(const u8 *, u32, u32, u32, void *) {}
void WriteFirmware(const Firmware &, u32, u32, void *) {}
void WriteDateTime(int, int, int, int, int, int, void *) {}

void MP_Begin(void *) {}
void MP_End(void *) {}
int MP_SendPacket(u8 *, int, u64, void *) { return 0; }
int MP_RecvPacket(u8 *, u64 *, void *) { return 0; }
int MP_SendCmd(u8 *, int, u64, void *) { return 0; }
int MP_SendReply(u8 *, int, u64, u16, void *) { return 0; }
int MP_SendAck(u8 *, int, u64, void *) { return 0; }
int MP_RecvHostPacket(u8 *, u64 *, void *) { return 0; }
u16 MP_RecvReplies(u8 *, u64, u16, void *) { return 0; }
int Net_SendPacket(u8 *, int, void *) { return 0; }
int Net_RecvPacket(u8 *, void *) { return 0; }

void Camera_Start(int, void *) {}
void Camera_Stop(int, void *) {}
void Camera_CaptureFrame(int, u32 *, int, int, bool, void *) {}
void Mic_Start(void *) {}
void Mic_Stop(void *) {}
int Mic_ReadInput(s16 *, int, void *) { return 0; }

AACDecoder *AAC_Init() { return nullptr; }
void AAC_DeInit(AACDecoder *) {}
bool AAC_Configure(AACDecoder *, int, int) { return false; }
bool AAC_DecodeFrame(AACDecoder *, const void *, int, void *, int) { return false; }

bool Addon_KeyDown(KeyType, void *) { return false; }
void Addon_RumbleStart(u32, void *) {}
void Addon_RumbleStop(void *) {}
float Addon_MotionQuery(MotionQueryType, void *) { return 0; }

DynamicLibrary *DynamicLibrary_Load(const char *) { return nullptr; }
void DynamicLibrary_Unload(DynamicLibrary *) {}
void *DynamicLibrary_LoadFunction(DynamicLibrary *, const char *) { return nullptr; }

} // namespace melonDS::Platform
