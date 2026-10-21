int count_even(const int* numbers, int length) {
    if (numbers == 0 || length <= 0) return 0;
    int count = 0;
    for (int i = 0; i < length; i++) {
        if (numbers[i] > 0 && numbers[i] % 2 == 0) {
            count++;
        }
    }
    return count;
}
