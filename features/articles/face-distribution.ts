/**
 * scripts/face-model/calibrate.mjs가 만든 코사인 유사도 분포(%).
 * -0.4부터 0.05 간격이다. 데이터: willalexm/synthetic-identity-faces (CC BY 4.0)
 */
export const BIN_START = -0.4;
export const BIN_WIDTH = 0.05;
export const DIFFERENT = [0,0.01,0.03,0.21,0.83,2.58,5.62,10.87,15.22,16.55,14.52,10.5,7.38,5.2,3.67,2.6,1.71,1.05,0.69,0.43,0.22,0.08,0.06,0,0,0,0,0,0];
export const SAME = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.03,0.14,0.63,1.28,3.47,6.93,11.65,17.58,18.94,17.83,12.28,6.24,2.99,0];
