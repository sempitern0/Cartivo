// The PS2 memory card as Cartivo stores it (ADR-022, revision 2026-11-30).
// Original Cartivo code, licensed like the bridge (ADR-014).
//
// Play! keeps a memory card as a folder (one file per save, Iop_McServ) in
// its own filesystem, which under Emscripten lives in memory. Cartivo saves
// it like the battery of the other consoles: a block of a fixed size, the
// 8 MiB of a real card. The block is
//
//   "CMC1", u32 entry count, then per entry (sorted by path):
//   u16 path length, the path ('/'-separated, relative to the card),
//   u32 size (0xFFFFFFFF for a folder), then the file's bytes;
//
// all little-endian, and zeros up to 8 MiB. A block of zeros is an empty
// card (a game never saved). Header-only and free of Play!: the native test
// (cores/play/test/card_test.cpp) builds it with the host's compiler.
#pragma once

#include <algorithm>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace card
{

namespace fs = std::filesystem;

constexpr size_t SIZE = 8 * 1024 * 1024;
constexpr uint32_t FOLDER = 0xFFFFFFFF;
constexpr char MAGIC[4] = {'C', 'M', 'C', '1'};

struct Entry
{
	std::string path;
	bool folder;
	fs::path source;
};

/** Every file and folder under `root`, sorted by path; none if it does not exist. */
inline std::vector<Entry> entries(const fs::path &root)
{
	std::vector<Entry> list;
	std::error_code error;
	if(!fs::is_directory(root, error)) return list;
	for(auto it = fs::recursive_directory_iterator(root); it != fs::recursive_directory_iterator(); ++it)
	{
		const bool folder = it->is_directory();
		if(!folder && !it->is_regular_file()) continue;
		list.push_back({fs::relative(it->path(), root).generic_string(), folder, it->path()});
	}
	std::sort(list.begin(), list.end(), [](const Entry &a, const Entry &b) { return a.path < b.path; });
	return list;
}

/** A path that stays inside the card: relative, no "..", no empty parts. */
inline bool safe(const std::string &path)
{
	if(path.empty() || path.front() == '/' || path.back() == '/') return false;
	if(path.find('\\') != std::string::npos || path.find('\0') != std::string::npos) return false;
	size_t start = 0;
	while(start <= path.size())
	{
		size_t end = path.find('/', start);
		if(end == std::string::npos) end = path.size();
		const std::string part = path.substr(start, end - start);
		if(part.empty() || part == "." || part == "..") return false;
		start = end + 1;
	}
	return true;
}

inline void put(std::vector<uint8_t> &out, uint32_t value, unsigned bytes)
{
	for(unsigned i = 0; i < bytes; i++) out.push_back(static_cast<uint8_t>(value >> (8 * i)));
}

/** The card under `root` as a block of SIZE bytes; throws if it does not fit. */
inline std::vector<uint8_t> pack(const fs::path &root)
{
	const auto list = entries(root);
	std::vector<uint8_t> out(MAGIC, MAGIC + 4);
	put(out, static_cast<uint32_t>(list.size()), 4);
	for(const auto &entry : list)
	{
		if(entry.path.size() > 0xFFFF) throw std::runtime_error("card path too long");
		put(out, static_cast<uint32_t>(entry.path.size()), 2);
		out.insert(out.end(), entry.path.begin(), entry.path.end());
		if(entry.folder)
		{
			put(out, FOLDER, 4);
			continue;
		}
		std::ifstream file(entry.source, std::ios::binary);
		std::vector<uint8_t> bytes((std::istreambuf_iterator<char>(file)), std::istreambuf_iterator<char>());
		if(!file.good() && !file.eof()) throw std::runtime_error("card file unreadable");
		if(bytes.size() >= FOLDER) throw std::runtime_error("card file too large");
		put(out, static_cast<uint32_t>(bytes.size()), 4);
		out.insert(out.end(), bytes.begin(), bytes.end());
		if(out.size() > SIZE) throw std::runtime_error("card full");
	}
	if(out.size() > SIZE) throw std::runtime_error("card full");
	out.resize(SIZE, 0);
	return out;
}

/**
 * Replaces the card under `root` with `block` (SIZE bytes). A block of zeros
 * leaves an empty card. Throws, with the card untouched, if the block is not
 * a card or names a path outside it.
 */
inline void unpack(const uint8_t *block, size_t length, const fs::path &root)
{
	if(length != SIZE) throw std::runtime_error("card of the wrong size");
	struct Item
	{
		std::string path;
		bool folder;
		const uint8_t *data;
		uint32_t size;
	};
	std::vector<Item> items;
	if(std::memcmp(block, MAGIC, 4) == 0)
	{
		size_t at = 4;
		auto get = [&](unsigned bytes) {
			if(length - at < bytes) throw std::runtime_error("card truncated");
			uint32_t value = 0;
			for(unsigned i = 0; i < bytes; i++) value |= static_cast<uint32_t>(block[at + i]) << (8 * i);
			at += bytes;
			return value;
		};
		const uint32_t count = get(4);
		for(uint32_t i = 0; i < count; i++)
		{
			const uint32_t pathLength = get(2);
			if(length - at < pathLength) throw std::runtime_error("card truncated");
			std::string path(reinterpret_cast<const char *>(block + at), pathLength);
			at += pathLength;
			if(!safe(path)) throw std::runtime_error("card path outside the card");
			const uint32_t size = get(4);
			if(size == FOLDER)
			{
				items.push_back({path, true, nullptr, 0});
				continue;
			}
			if(length - at < size) throw std::runtime_error("card truncated");
			items.push_back({path, false, block + at, size});
			at += size;
		}
	}
	else if(std::any_of(block, block + length, [](uint8_t b) { return b != 0; }))
		throw std::runtime_error("not a card");

	std::error_code error;
	fs::remove_all(root, error);
	fs::create_directories(root);
	for(const auto &item : items)
	{
		const fs::path target = root / fs::path(item.path);
		if(item.folder)
		{
			fs::create_directories(target);
			continue;
		}
		fs::create_directories(target.parent_path());
		std::ofstream file(target, std::ios::binary | std::ios::trunc);
		file.write(reinterpret_cast<const char *>(item.data), item.size);
		if(!file) throw std::runtime_error("card file unwritable");
	}
}

/**
 * Changes when anything on the card changes: FNV-1a over every path, size
 * and byte, so the host packs the card only after a game wrote. Content,
 * not dates: games rewrite a save in place with the same size, and the
 * module's in-memory filesystem gives no guarantee about modification times.
 * A card holds at most 8 MiB, usually a few hundred KiB.
 */
inline uint32_t signature(const fs::path &root)
{
	uint32_t hash = 2166136261u;
	auto mix = [&](const void *data, size_t size) {
		const auto *bytes = static_cast<const uint8_t *>(data);
		for(size_t i = 0; i < size; i++)
		{
			hash ^= bytes[i];
			hash *= 16777619u;
		}
	};
	std::vector<char> chunk(64 * 1024);
	for(const auto &entry : entries(root))
	{
		mix(entry.path.data(), entry.path.size() + 1); // with its terminator
		if(entry.folder)
		{
			mix(&FOLDER, sizeof(FOLDER));
			continue;
		}
		std::ifstream file(entry.source, std::ios::binary);
		uint64_t size = 0;
		while(file.read(chunk.data(), chunk.size()) || file.gcount() > 0)
		{
			const auto read = static_cast<size_t>(file.gcount());
			mix(chunk.data(), read);
			size += read;
		}
		mix(&size, sizeof(size));
	}
	return hash;
}

} // namespace card
