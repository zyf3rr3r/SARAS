public class Solution {
    public int countEven(int[] numbers) {
        if (numbers == null) return 0;
        int count = 0;
        for (int n : numbers) {
            if (n > 0 && n % 2 == 0) {
                count++;
            }
        }
        return count;
    }
}
