// Native test of the PS2 memory card block (src/card.h), with the host's
// compiler and no Play!:
//
//   g++ -std=c++17 -O1 -Wall -Wextra -Werror cores/play/test/card_test.cpp -o /tmp/card_test && /tmp/card_test
#include "../src/card.h"

#include <cassert>
#include <cstdio>
#include <fstream>

namespace fs = std::filesystem;

static void write(const fs::path &path, const std::string &text)
{
	fs::create_directories(path.parent_path());
	std::ofstream(path, std::ios::binary) << text;
}

static std::string read(const fs::path &path)
{
	std::ifstream file(path, std::ios::binary);
	return std::string((std::istreambuf_iterator<char>(file)), std::istreambuf_iterator<char>());
}

static bool throws(const std::vector<uint8_t> &block, const fs::path &root)
{
	try
	{
		card::unpack(block.data(), block.size(), root);
	}
	catch(const std::exception &)
	{
		return true;
	}
	return false;
}

int main()
{
	const fs::path base = fs::temp_directory_path() / "cartivo-card-test";
	fs::remove_all(base);
	const fs::path a = base / "a", b = base / "b";

	// No card yet: an empty block, and a block of zeros is an empty card.
	auto empty = card::pack(a);
	assert(empty.size() == card::SIZE);
	card::unpack(std::vector<uint8_t>(card::SIZE, 0).data(), card::SIZE, b);
	assert(fs::is_directory(b) && fs::is_empty(b));

	// Round trip: files, nested folders, an empty folder, binary data.
	write(a / "BESLES-12345SH2" / "icon.sys", std::string("PS2D\0\x01\xff", 7));
	write(a / "BESLES-12345SH2" / "save.dat", std::string(300000, 'x'));
	fs::create_directories(a / "empty");
	const auto before = card::signature(a);
	auto block = card::pack(a);
	assert(block.size() == card::SIZE);
	card::unpack(block.data(), block.size(), b);
	assert(read(b / "BESLES-12345SH2" / "icon.sys") == std::string("PS2D\0\x01\xff", 7));
	assert(read(b / "BESLES-12345SH2" / "save.dat") == std::string(300000, 'x'));
	assert(fs::is_directory(b / "empty"));
	assert(card::pack(b) == block); // deterministic

	// A write changes the signature; nothing else does.
	assert(card::signature(a) == before);
	write(a / "BESLES-12345SH2" / "save.dat", std::string(300001, 'y'));
	assert(card::signature(a) != before);

	// A rewrite of the same size with the same date still changes it: games
	// rewrite their save in place, and MEMFS dates are not to be relied on.
	{
		const fs::path save = a / "BESLES-12345SH2" / "save.dat";
		const auto when = fs::last_write_time(save);
		const auto previous = card::signature(a);
		write(save, std::string(300001, 'z'));
		fs::last_write_time(save, when);
		assert(card::signature(a) != previous);
	}

	// Loading a card replaces what was there.
	write(b / "stale.bin", "old");
	card::unpack(empty.data(), empty.size(), b);
	assert(fs::is_empty(b));

	// Refused, with the card untouched.
	card::unpack(block.data(), block.size(), b);
	auto broken = block;
	broken[0] = 'X';
	assert(throws(broken, b));
	auto truncated = block;
	truncated[4] = 0xff; // claims 255 entries
	assert(throws(truncated, b));
	assert(throws(std::vector<uint8_t>(16, 0), b)); // wrong size
	for(const char *name : {"../escape", "/abs", "a//b", "a/./b", "a\\b", "a/"})
	{
		std::vector<uint8_t> evil(card::MAGIC, card::MAGIC + 4);
		card::put(evil, 1, 4);
		card::put(evil, static_cast<uint32_t>(strlen(name)), 2);
		evil.insert(evil.end(), name, name + strlen(name));
		card::put(evil, 1, 4);
		evil.push_back('z');
		evil.resize(card::SIZE, 0);
		assert(throws(evil, b));
	}
	assert(read(b / "BESLES-12345SH2" / "save.dat") == std::string(300000, 'x'));
	assert(!fs::exists(base / "escape"));

	// More than a real card holds.
	write(a / "huge.bin", std::string(card::SIZE, 'h'));
	bool full = false;
	try
	{
		card::pack(a);
	}
	catch(const std::exception &)
	{
		full = true;
	}
	assert(full);

	fs::remove_all(base);
	std::puts("card_test: ok");
	return 0;
}
