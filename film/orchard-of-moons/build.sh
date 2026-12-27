#!/bin/sh
cd "$(dirname "$0")" && g++ -std=c++17 -O3 -march=native -ffast-math -fopenmp -Wall -Wno-misleading-indentation -Wno-unused-variable -Wno-unused-but-set-variable src/main.cpp -o moon
