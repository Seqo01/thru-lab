/* Standalone GNU SIM diagnostic. No Thru SDK, libc or ThruVM entry point.
   Only the branch may be compressed. A taken branch exits with status 0. */
.global _start
_start:
.option norvc
  li a0,0
#ifdef __riscv_compressed
.option rvc
#endif
  beqz a0,done
.option norvc
  li a0,1
done:
  li a7,93
  ecall
