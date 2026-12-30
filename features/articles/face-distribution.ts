/**
 * scripts/face-model/calibrate.mjs가 만든 코사인 유사도 분포(%).
 * -0.4부터 0.05 간격이다. 데이터: willalexm/synthetic-identity-faces (CC BY 4.0)
 */
export const BIN_START = -0.4;
export const BIN_WIDTH = 0.05;
export const DIFFERENT = [0,0,0,0.01,0.07,0.29,1.14,3.08,6.59,9.89,12.44,12.88,11.13,9.78,8.14,6.93,5.58,4.52,3.26,2.19,1.23,0.56,0.19,0.09,0.01,0,0,0,0];
export const SAME = [0,0,0,0,0,0,0,0,0,0,0,0,0,0.04,0.02,0.1,0.35,0.85,1.85,3.94,7.06,12.94,16.67,18.8,17.19,11.96,5.46,2.75,0];
