// User-level installer. No shell, sudo, quarantine removal, or arbitrary commands.
#include <stdint.h>
#include <sys/event.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <sys/types.h>
#include <sys/param.h>
#include <fcntl.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <errno.h>
#include <time.h>
extern char **environ;
static int run(char *const args[]) {
  pid_t pid; int status;
  if(posix_spawn(&pid,args[0],NULL,NULL,args,environ)!=0)return -1;
  while(waitpid(pid,&status,0)<0){if(errno!=EINTR)return -1;}
  return WIFEXITED(status)?WEXITSTATUS(status):-1;
}
static int launch(const char *target,const char *token){
  char argument[128];snprintf(argument,sizeof(argument),"--epsilon-update-token=%s",token);
  char *args[]={"/usr/bin/open","-n","-a",(char*)target,"--args",argument,NULL};
  return run(args);
}
static int owned_directory(const char *path,int private){
  struct stat st;if(lstat(path,&st)!=0||!S_ISDIR(st.st_mode)||st.st_uid!=getuid())return 0;
  return !private||(st.st_mode&077)==0;
}
int main(int argc,char **argv){
  if(argc!=6||getuid()==0)return 2;
  char *end=NULL;long oldpid=strtol(argv[1],&end,10);
  if(!end||*end||oldpid<=1||oldpid!=getppid())return 3;
  const char *target=argv[2],*candidate=argv[3],*root=argv[4],*token=argv[5];
  if(strlen(token)!=36||strspn(token,"0123456789abcdef-")!=36)return 4;
  char expected[MAXPATHLEN],parent[MAXPATHLEN],marker[MAXPATHLEN],ack[MAXPATHLEN];
  if(strlen(target)>=sizeof(parent))return 4;
  strcpy(parent,target);char *slash=strrchr(parent,'/');if(!slash)return 4;*slash='\0';
  if(snprintf(expected,sizeof(expected),"%s/.epsilon-math-update-%s",parent,token)>=(int)sizeof(expected)||strcmp(root,expected))return 4;
  if(snprintf(expected,sizeof(expected),"%s/candidate.app",root)>=(int)sizeof(expected)||strcmp(candidate,expected))return 4;
  if(!owned_directory(root,1)||!owned_directory(candidate,0)||!owned_directory(target,0))return 4;
  if(snprintf(marker,sizeof(marker),"%s/swapped",root)>=(int)sizeof(marker)||snprintf(ack,sizeof(ack),"%s/boot-ok",root)>=(int)sizeof(ack))return 4;
  int queue=kqueue();if(queue<0)return 5;
  struct kevent registration,event;
  EV_SET(&registration,(uintptr_t)oldpid,EVFILT_PROC,EV_ADD|EV_ENABLE,NOTE_EXIT,0,NULL);
  if(kevent(queue,&registration,1,NULL,0,NULL)<0){close(queue);return 5;}
  puts("READY");fflush(stdout);
  (void)freopen("/dev/null","w",stdout);
  struct timespec limit={90,0};
  int result=kevent(queue,NULL,0,&event,1,&limit);close(queue);
  if(result!=1||!(event.fflags&NOTE_EXIT))return 6;
  // Atomic exchange preserves the previous app even if power is interrupted.
  if(renameatx_np(AT_FDCWD,target,AT_FDCWD,candidate,RENAME_SWAP)!=0){
    launch(target,token);return 7;
  }
  int fd=open(marker,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
  if(fd<0||write(fd,token,strlen(token))!=(ssize_t)strlen(token)||fsync(fd)!=0){
    if(fd>=0)close(fd);
    if(renameatx_np(AT_FDCWD,target,AT_FDCWD,candidate,RENAME_SWAP)==0)launch(target,token);
    return 8;
  }
  close(fd);
  if(launch(target,token)!=0){
    if(renameatx_np(AT_FDCWD,target,AT_FDCWD,candidate,RENAME_SWAP)==0)launch(target,token);
    return 9;
  }
  // Gatekeeper may require approval. Retain the old bundle if the new
  // application does not confirm a healthy startup. Never kill another app.
  for(int i=0;i<120;i++){
    struct stat st;
    if(lstat(ack,&st)==0&&S_ISREG(st.st_mode)&&st.st_uid==getuid()){
      char *args[]={"/bin/rm","-rf","--",(char*)root,NULL};return run(args);
    }
    sleep(1);
  }
  return 10;
}
